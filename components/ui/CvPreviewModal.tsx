"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PROFILE_DATA } from "@/data/portfolioData";
import { CvDownloadButton } from "@/components/ui/CvDownloadButton";

interface CvPreviewModalProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  isOpen: boolean;
  onClose: () => void;
}

type PreviewState = "idle" | "loading" | "ready" | "error";

export function CvPreviewModal({
  dialogRef,
  isOpen,
  onClose,
}: CvPreviewModalProps) {
  const [previewState, setPreviewState] = useState<PreviewState>("idle");
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const initializedRef = useRef(false);
  const blobUrlRef = useRef<string | null>(null);

  const loadCvPreview = useCallback(async (signal?: AbortSignal) => {
    setPreviewState("loading");
    setErrorMsg("");

    try {
      const response = await fetch(PROFILE_DATA.cvUrl, {
        method: "GET",
        cache: "no-store",
        signal,
      });

      if (!response.ok) {
        let message = "Unable to load CV document from storage.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data?.error) message = data.error;
        } catch {
          // Keep default error message
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      if (signal?.aborted) return;

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      blobUrlRef.current = nextUrl;
      setBlobUrl(nextUrl);
      setPreviewState("ready");
    } catch (error) {
      if (signal?.aborted) return;
      const message =
        error instanceof Error
          ? error.message
          : "Unable to load CV document.";
      setErrorMsg(message);
      setPreviewState("error");
    }
  }, []);

  // Sync open/close with native <dialog> and fetch CV when opened
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [dialogRef, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (blobUrlRef.current) {
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(() => {
      void loadCvPreview(controller.signal);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [isOpen, loadCvPreview]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  // Native close sync + backdrop light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      onClose();
    };

    dialog.addEventListener("close", handleNativeClose);

    if (!initializedRef.current && !("closedBy" in HTMLDialogElement.prototype)) {
      initializedRef.current = true;
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;

        if (isDialogContent) return;
        dialog.close();
      };

      dialog.addEventListener("click", handleBackdropClick);
      return () => {
        dialog.removeEventListener("close", handleNativeClose);
        dialog.removeEventListener("click", handleBackdropClick);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleNativeClose);
    };
  }, [dialogRef, onClose]);

  const showLoading =
    previewState === "loading" || (isOpen && previewState === "idle");

  return (
    <dialog
      ref={dialogRef}
      className="cv-modal"
      aria-labelledby="cv-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="cv-modal-inner">
        <div className="cv-modal-header">
          <div>
            <h2 id="cv-modal-title" className="cv-modal-title">
              {PROFILE_DATA.name} • Curriculum Vitae
            </h2>
            <p className="cv-modal-subtitle">
              Fullstack Engineer • Indomobil Group &amp; Blibli.com
            </p>
          </div>
          <div className="cv-modal-actions">
            <CvDownloadButton
              className="btn-gold-sm"
              idleLabel="Download PDF"
              loadingLabel="Preparing..."
              successLabel="Downloaded"
              showToast={false}
            />
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="btn-outline-sm"
            >
              Close
            </button>
          </div>
        </div>

        <div className="cv-modal-stage" aria-busy={showLoading}>
          {showLoading && (
            <div className="cv-loading-panel" role="status" aria-live="polite">
              <div className="cv-loading-emblem" aria-hidden="true">
                <span className="cv-loading-ring" />
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="13" y2="17" />
                </svg>
              </div>

              <div className="cv-loading-eyebrow">PREPARING DOCUMENT</div>
              <h3 className="cv-loading-title">Retrieving Your CV</h3>
              <p className="cv-loading-desc">
                Streaming the latest Resume PDF...
              </p>

              <div className="cv-progress-rail cv-loading-rail" aria-hidden="true">
                <div className="cv-progress-bar" />
              </div>
            </div>
          )}

          {previewState === "error" && (
            <div className="cv-loading-panel" role="alert">
              <div className="cv-loading-eyebrow">DOCUMENT UNAVAILABLE</div>
              <h3 className="cv-loading-title">Could Not Load CV</h3>
              <p className="cv-loading-desc">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadCvPreview()}
                className="btn-gold-sm cv-retry-btn"
              >
                Try Again
              </button>
            </div>
          )}

          {previewState === "ready" && blobUrl && (
            <iframe
              src={blobUrl}
              title="Antonio Ryanlie Curriculum Vitae PDF"
              className="cv-modal-iframe"
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
