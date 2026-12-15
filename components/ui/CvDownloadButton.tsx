"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { PROFILE_DATA } from "@/data/portfolioData";

interface CvDownloadButtonProps {
  className: string;
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
  showToast?: boolean;
}

type DownloadStatus = "idle" | "loading" | "success" | "error";

export function CvDownloadButton({
  className,
  idleLabel,
  loadingLabel = "Preparing CV...",
  successLabel = "CV Ready",
  showToast = true,
}: CvDownloadButtonProps) {
  const [status, setStatus] = useState<DownloadStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const handleDownload = async () => {
    if (status === "loading") return;

    setStatus("loading");
    setErrorMessage("");

    try {
      const response = await fetch(PROFILE_DATA.cvDownloadUrl, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        let message = "Unable to retrieve CV right now.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) message = payload.error;
        } catch {
          // Keep default fallback message
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "Resume-Antonio-Ryanlie.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 1000);

      setStatus("success");
      window.setTimeout(() => {
        setStatus((current) => (current === "success" ? "idle" : current));
      }, 2400);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to retrieve CV right now.";
      setErrorMessage(message);
      setStatus("error");
      window.setTimeout(() => {
        setStatus((current) => (current === "error" ? "idle" : current));
      }, 4200);
    }
  };

  const isLoading = status === "loading";

  const toast =
    showToast && status !== "idle" && typeof document !== "undefined"
      ? createPortal(
          <div
            className={`cv-status-toast is-${status}`}
            role="status"
            aria-live="polite"
          >
            <div className="cv-toast-head">
              <span className="cv-toast-indicator" aria-hidden="true">
                {status === "loading" && <span className="cv-gold-spinner" />}
                {status === "success" && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                {status === "error" && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                )}
              </span>

              <div className="cv-toast-copy">
                <span className="cv-toast-eyebrow">
                  {status === "loading" && "PREPARING DOCUMENT"}
                  {status === "success" && "DOWNLOAD READY"}
                  {status === "error" && "RETRIEVAL FAILED"}
                </span>
                <span className="cv-toast-text">
                  {status === "loading" &&
                    "Fetching Resume..."}
                  {status === "success" && "Resume download has started."}
                  {status === "error" && errorMessage}
                </span>
              </div>

              {status !== "loading" && (
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="cv-toast-dismiss"
                  aria-label="Dismiss notification"
                >
                  ×
                </button>
              )}
            </div>

            {status === "loading" && (
              <div className="cv-progress-rail" aria-hidden="true">
                <div className="cv-progress-bar" />
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={isLoading}
        aria-busy={isLoading}
        className={`${className} cv-action-btn ${isLoading ? "is-loading" : ""}`}
      >
        {isLoading && (
          <span className="cv-btn-spinner" aria-hidden="true" />
        )}
        <span>
          {isLoading
            ? loadingLabel
            : status === "success"
              ? successLabel
              : idleLabel}
        </span>
      </button>
      {toast}
    </>
  );
}
