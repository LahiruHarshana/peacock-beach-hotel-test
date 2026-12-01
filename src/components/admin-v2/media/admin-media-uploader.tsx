"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

type Category = "rooms" | "events" | "restaurant" | "general";

type FileJob = {
  id: string;
  file: File;
  status: "queued" | "uploading" | "done" | "failed";
  progress: number | null;
  error?: string;
};

const MAX_CONCURRENT = 2;

async function uploadOne(file: File, category: Category, onProgress: (pct: number | null) => void) {
  const signRes = await fetch("/api/admin/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category, resourceType: "image" }),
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
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject(new Error("Upload response was not valid."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and retry."));
    xhr.send(body);
  });
  if (!cloudBody.public_id) throw new Error(cloudBody.error?.message ?? "Cloudinary rejected the file.");

  const complete = await fetch("/api/admin/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicId: cloudBody.public_id,
      resourceType: "image",
      category,
    }),
  });
  const verified = await complete.json();
  if (!verified.ok) throw new Error(verified.error?.message ?? "Server could not verify the upload.");
  onProgress(null);
  return { publicId: verified.data.publicId as string, secureUrl: verified.data.secureUrl as string };
}

async function runPool(
  jobs: FileJob[],
  category: Category,
  update: (id: string, patch: Partial<FileJob>) => void,
  onUploaded?: (asset: { publicId: string; secureUrl: string }) => void,
) {
  let index = 0;
  async function worker() {
    while (index < jobs.length) {
      const job = jobs[index++]!;
      update(job.id, { status: "uploading", progress: 0 });
      try {
        const result = await uploadOne(job.file, category, (pct) => update(job.id, { progress: pct }));
        update(job.id, { status: "done", progress: null });
        onUploaded?.(result);
        toast.success(`Uploaded ${job.file.name}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed.";
        update(job.id, { status: "failed", progress: null, error: message });
        toast.error(message);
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

  function patchJob(id: string, patch: Partial<FileJob>) {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function startUpload(batch: FileJob[]) {
    setRunning(true);
    await runPool(batch, category, patchJob, onUploaded);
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
    const single = { ...job, status: "queued" as const, error: undefined, progress: null };
    setJobs((list) => list.map((j) => (j.id === job.id ? single : j)));
    void startUpload([single]);
  }

  const summary = {
    done: jobs.filter((j) => j.status === "done").length,
    failed: jobs.filter((j) => j.status === "failed").length,
    inProgress: jobs.filter((j) => j.status === "uploading").length,
  };

  return (
    <div className="space-y-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
      <label className="block text-sm font-medium">
        Upload images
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
          {summary.done} succeeded · {summary.failed} failed · {summary.inProgress} in progress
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
            {job.status === "failed" ? (
              <AdminButton type="button" size="sm" variant="secondary" onClick={() => retry(job)}>
                Retry
              </AdminButton>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}