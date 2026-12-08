"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

type Category = "rooms" | "events" | "restaurant" | "general";

type FileJob = {
  id: string;
  file: File;
  status: "queued" | "uploading" | "registering" | "done" | "failed" | "cancelled";
  progress: number | null;
  error?: string;
  cancelled?: boolean;
  pendingRegistration?: { publicId: string; category: Category };
};

const MAX_CONCURRENT = 2;

type UploadHandlers = {
  onProgress: (pct: number | null) => void;
  signal: AbortSignal;
};

async function uploadOne(file: File, category: Category, handlers: UploadHandlers) {
  if (handlers.signal.aborted) throw new Error("Upload cancelled.");

  const signRes = await fetch("/api/admin/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category, resourceType: "image" }),
    signal: handlers.signal,
  });
  const signed = await signRes.json();
  if (!signed.ok) throw new Error(signed.error?.message ?? "Could not start upload.");
  if (file.size > signed.data.maxBytes) throw new Error("File is larger than 8 MB.");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", signed.data.apiKey);
  body.append("timestamp", String(signed.data.timestamp));
  body.append("signature", signed.data.signature);
  body.append("folder", signed.data.folder);
  body.append("allowed_formats", signed.data.allowedFormats);

  const cloudBody = await new Promise<{ public_id?: string; error?: { message?: string } }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${signed.data.cloudName}/image/upload`);
    const onAbort = () => {
      xhr.abort();
      reject(new Error("Upload cancelled."));
    };
    handlers.signal.addEventListener("abort", onAbort, { once: true });
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) handlers.onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      handlers.signal.removeEventListener("abort", onAbort);
      if (handlers.signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject(new Error("Upload response was not valid."));
      }
    };
    xhr.onerror = () => {
      handlers.signal.removeEventListener("abort", onAbort);
      reject(new Error("Upload failed. Check your connection and retry."));
    };
    xhr.onabort = () => {
      handlers.signal.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };
    xhr.send(body);
  });

  if (!cloudBody.public_id) throw new Error(cloudBody.error?.message ?? "Cloudinary rejected the file.");

  handlers.onProgress(100);
  const complete = await fetch("/api/admin/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicId: cloudBody.public_id,
      resourceType: "image",
      category,
    }),
    signal: handlers.signal,
  });
  const verified = await complete.json();
  if (!verified.ok) {
    const err = new Error(verified.error?.message ?? "Server could not verify the upload.") as Error & {
      pendingRegistration?: { publicId: string; category: Category };
    };
    err.pendingRegistration = { publicId: cloudBody.public_id, category };
    throw err;
  }
  handlers.onProgress(null);
  return { publicId: verified.data.publicId as string, secureUrl: verified.data.secureUrl as string };
}

async function retryRegistration(publicId: string, category: Category) {
  const complete = await fetch("/api/admin/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId, resourceType: "image", category }),
  });
  const verified = await complete.json();
  if (!verified.ok) throw new Error(verified.error?.message ?? "Registration retry failed.");
  return { publicId: verified.data.publicId as string, secureUrl: verified.data.secureUrl as string };
}

async function runPool(
  jobs: FileJob[],
  category: Category,
  update: (id: string, patch: Partial<FileJob>) => void,
  controllers: Map<string, AbortController>,
  onUploaded?: (asset: { publicId: string; secureUrl: string }) => void,
) {
  let index = 0;
  async function worker() {
    while (index < jobs.length) {
      const job = jobs[index++]!;
      if (job.cancelled) continue;
      const controller = new AbortController();
      controllers.set(job.id, controller);
      update(job.id, { status: "uploading", progress: 0 });
      try {
        const result = await uploadOne(job.file, category, {
          onProgress: (pct) => update(job.id, { progress: pct }),
          signal: controller.signal,
        });
        update(job.id, { status: "done", progress: null, pendingRegistration: undefined });
        onUploaded?.(result);
        toast.success(`Uploaded ${job.file.name}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed.";
        const pending = (err as Error & { pendingRegistration?: { publicId: string; category: Category } })
          .pendingRegistration;
        update(job.id, {
          status: message.includes("cancelled") ? "cancelled" : "failed",
          progress: null,
          error: message,
          pendingRegistration: pending,
        });
        if (!message.includes("cancelled")) toast.error(message);
      } finally {
        controllers.delete(job.id);
      }
    }
  }
  const workers = Array.from({ length: Math.min(MAX_CONCURRENT, jobs.length) }, () => worker());
  await Promise.all(workers);
}

export function AdminMediaUploader({
  category,
  onUploaded,
}: {
  category: Category;
  onUploaded?: (asset: { publicId: string; secureUrl: string }) => void;
}) {
  const [jobs, setJobs] = useState<FileJob[]>([]);
  const [running, setRunning] = useState(false);
  const controllersRef = useRef(new Map<string, AbortController>());

  function patchJob(id: string, patch: Partial<FileJob>) {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function startUpload(batch: FileJob[]) {
    setRunning(true);
    await runPool(batch, category, patchJob, controllersRef.current, onUploaded);
    setRunning(false);
  }

  function onFilesSelected(files: FileList | null) {
    if (!files?.length) return;
    const added: FileJob[] = Array.from(files).map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
      status: "queued",
      progress: null,
    }));
    setJobs((current) => [...added, ...current]);
    void startUpload(added);
  }

  function retry(job: FileJob) {
    if (job.pendingRegistration) {
      void (async () => {
        patchJob(job.id, { status: "registering", error: undefined });
        try {
          const result = await retryRegistration(job.pendingRegistration!.publicId, job.pendingRegistration!.category);
          patchJob(job.id, { status: "done", pendingRegistration: undefined });
          onUploaded?.(result);
          toast.success("Registration completed");
        } catch (err) {
          const message = err instanceof Error ? err.message : "Retry failed.";
          patchJob(job.id, { status: "failed", error: message });
          toast.error(message);
        }
      })();
      return;
    }
    const single = { ...job, status: "queued" as const, error: undefined, progress: null, cancelled: false };
    setJobs((list) => list.map((j) => (j.id === job.id ? single : j)));
    void startUpload([single]);
  }

  function cancelJob(job: FileJob) {
    if (job.status === "queued") {
      setJobs((list) => list.map((j) => (j.id === job.id ? { ...j, status: "cancelled", cancelled: true } : j)));
      return;
    }
    if (job.status === "uploading") {
      const controller = controllersRef.current.get(job.id);
      controller?.abort();
      setJobs((list) => list.map((j) => (j.id === job.id ? { ...j, status: "cancelled", cancelled: true } : j)));
    }
  }

  const summary = {
    done: jobs.filter((j) => j.status === "done").length,
    failed: jobs.filter((j) => j.status === "failed").length,
    inProgress: jobs.filter((j) => j.status === "uploading" || j.status === "registering").length,
    cancelled: jobs.filter((j) => j.status === "cancelled").length,
  };

  return (
    <div
      className="space-y-4 rounded-xl border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface)] p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFilesSelected(e.dataTransfer.files);
      }}
    >
      <label className="block text-sm font-medium">
        Upload images (drag & drop or choose)
        <AdminInput
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="mt-2"
          disabled={running}
          onChange={(e) => onFilesSelected(e.target.files)}
        />
      </label>
      {jobs.length > 0 ? (
        <p className="text-xs text-[var(--admin-text-secondary)]">
          {summary.done} succeeded · {summary.failed} failed · {summary.inProgress} in progress · {summary.cancelled}{" "}
          cancelled
          {running ? " · batch active" : ""}
        </p>
      ) : null}
      <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
        {jobs.map((job) => (
          <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--admin-surface-muted)] px-3 py-2">
            <span className="truncate">{job.file.name}</span>
            <span className="text-xs text-[var(--admin-text-secondary)]">
              {job.status === "uploading" && job.progress != null ? `${job.progress}%` : job.status}
            </span>
            {job.status === "queued" || job.status === "uploading" ? (
              <AdminButton type="button" size="sm" variant="secondary" onClick={() => cancelJob(job)}>
                Cancel
              </AdminButton>
            ) : null}
            {job.status === "failed" ? (
              <AdminButton type="button" size="sm" variant="secondary" onClick={() => retry(job)}>
                {job.pendingRegistration ? "Retry registration" : "Retry upload"}
              </AdminButton>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-[var(--admin-text-secondary)]">
        Cancelling the browser request does not guarantee Cloudinary did not receive the file. Use registration retry if
        upload succeeded but MongoDB registration failed.
      </p>
    </div>
  );
}