"use client";

import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type RenderTask,
} from "pdfjs-dist";
import { MENU_PDF_DOWNLOAD_FILENAME, MENU_PDF_URL } from "@/lib/dining/menu-pdf";
import {
  RestaurantBody,
  RestaurantDisplayTitle,
  RestaurantSceneLabel,
} from "@/components/site/restaurant/restaurant-ui";

GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

function isCancelledRender(error: unknown) {
  if (!error || typeof error !== "object" || !("name" in error)) return false;
  const name = String(error.name);
  return name === "RenderingCancelledException" || name === "AbortException";
}

/** Attach a rejection handler before any await so cancel() cannot surface as unhandled. */
function renderQuietly(task: RenderTask) {
  return task.promise.then(
    () => "done" as const,
    (error: unknown) => {
      if (isCancelledRender(error)) return "cancelled" as const;
      throw error;
    },
  );
}

export function MenuPdfViewerSection({ scene }: { scene: string }) {
  const t = useTranslations("Dining");
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const renderQueueRef = useRef<Promise<void>>(Promise.resolve());
  const errorMessageRef = useRef(t("menuPdfError"));
  errorMessageRef.current = t("menuPdfError");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const loadingTask = getDocument({ url: MENU_PDF_URL });
    loadingTaskRef.current = loadingTask;
    const loaded = loadingTask.promise.then(
      (pdf) => pdf,
      () => null,
    );

    void loaded.then((pdf) => {
      if (cancelled) return;
      if (!pdf) {
        setError(errorMessageRef.current);
        setLoading(false);
        return;
      }
      pdfRef.current = pdf;
      setNumPages(pdf.numPages);
      setPageNum(1);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      pdfRef.current = null;
      void loadingTask.destroy().catch(() => undefined);
      loadingTaskRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pdf = pdfRef.current;
    const frame = frameRef.current;
    if (!pdf || !frame || loading || error || numPages === 0) return;

    let disposed = false;
    let lastWidth = frame.clientWidth;
    let resizeFrame = 0;

    const paintPage = async (pageNumber: number) => {
      const canvas = canvasRef.current;
      const target = frameRef.current;
      if (!canvas || !target || disposed || pdfRef.current !== pdf) return;

      const page = await pdf.getPage(pageNumber);
      if (disposed || pdfRef.current !== pdf) return;

      const frameStyle = getComputedStyle(target);
      const horizontalPadding =
        Number.parseFloat(frameStyle.paddingLeft) + Number.parseFloat(frameStyle.paddingRight);
      const cssWidth = Math.max(target.clientWidth - horizontalPadding, 280);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: cssWidth / baseViewport.width });
      const outputScale = window.devicePixelRatio || 1;
      const context = canvas.getContext("2d");
      if (!context || disposed) return;

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const task = page.render({
        canvasContext: context,
        viewport,
        canvas,
        transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
      });
      const settled = renderQuietly(task);
      renderTaskRef.current = task;
      try {
        await settled;
      } finally {
        if (renderTaskRef.current === task) renderTaskRef.current = null;
      }
    };

    const enqueue = (pageNumber: number) => {
      if (disposed) return;
      renderTaskRef.current?.cancel();
      renderQueueRef.current = renderQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          if (disposed || pdfRef.current !== pdf) return;
          try {
            await paintPage(pageNumber);
          } catch {
            if (!disposed) setError(errorMessageRef.current);
          }
        });
    };

    enqueue(pageNum);

    const observer = new ResizeObserver(() => {
      const width = frame.clientWidth;
      if (Math.abs(width - lastWidth) < 2) return;
      lastWidth = width;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => enqueue(pageNum));
    });
    observer.observe(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(resizeFrame);
      observer.disconnect();
      renderTaskRef.current?.cancel();
    };
  }, [error, loading, numPages, pageNum]);

  function goPrev() {
    setPageNum((p) => Math.max(1, p - 1));
  }

  function goNext() {
    setPageNum((p) => Math.min(numPages, p + 1));
  }

  return (
    <section
      className="scroll-mt-24 border-t border-line bg-surface/20 px-[5vw] py-16 md:px-[7vw] md:py-24"
      aria-label={t("menuPdfTitle")}
    >
      <div className="mx-auto max-w-[82rem]">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <RestaurantSceneLabel className="text-signal">{scene}</RestaurantSceneLabel>
            <RestaurantDisplayTitle
              as="h2"
              className="mt-3 text-[clamp(1.85rem,3.5vw,3.25rem)] leading-[0.95]"
            >
              {t("menuPdfTitle")}
            </RestaurantDisplayTitle>
            <RestaurantBody className="mt-4 text-sm leading-relaxed text-mist md:text-base">
              {t("menuPdfLede")}
            </RestaurantBody>
          </div>
          <a
            href={MENU_PDF_URL}
            download={MENU_PDF_DOWNLOAD_FILENAME}
            className="group inline-flex shrink-0 items-center justify-center gap-2.5 self-start rounded-full bg-paper px-7 py-3.5 text-[0.58rem] uppercase tracking-[0.22em] text-canvas transition-colors duration-300 hover:bg-paper/90 md:self-auto"
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden />
            <span>{t("menuPdfDownload")}</span>
          </a>
        </div>

        <div className="relative mt-10 overflow-hidden rounded-[1.75rem] bg-canvas/40 p-3 ring-1 ring-line/30 md:mt-12 md:p-6">
          {loading ? (
            <div className="flex min-h-[min(70vh,32rem)] flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-signal"
                aria-hidden
              />
              <p className="text-sm text-mist">{t("menuPdfLoading")}</p>
            </div>
          ) : null}

          {error ? (
            <p className="min-h-[12rem] px-6 py-16 text-center text-sm text-mist" role="alert">
              {error}
            </p>
          ) : null}

          {!loading && !error ? (
            <>
              <div
                ref={frameRef}
                className="flex justify-center overflow-hidden rounded-xl bg-surface/80 p-2 shadow-inner md:p-4"
              >
                <canvas ref={canvasRef} className="max-w-full" />
              </div>
              {numPages > 1 ? (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t border-line/40 pt-4">
                  <button
                    type="button"
                    onClick={goPrev}
                    disabled={pageNum <= 1}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[0.58rem] uppercase tracking-[0.16em] text-paper transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                    {t("menuPdfPrevious")}
                  </button>
                  <p className="min-w-[5rem] text-center text-sm tabular-nums text-mist">
                    {t("menuPdfPageOf", { current: pageNum, total: numPages })}
                  </p>
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={pageNum >= numPages}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-[0.58rem] uppercase tracking-[0.16em] text-paper transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("menuPdfNext")}
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}