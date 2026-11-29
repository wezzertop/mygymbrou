"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { useHideCoachFab } from "./tokens";

export interface ResponsiveModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Si true, en móvil ocupa pantalla completa sin bordes muertos */
  fullScreenMobile?: boolean;
}

export function ResponsiveModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = "sm:max-w-2xl",
  footer,
  children,
  fullScreenMobile = true,
}: ResponsiveModalProps) {
  useHideCoachFab(open);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-[70] flex bg-black/80 backdrop-blur-sm ${
        fullScreenMobile
          ? "items-stretch justify-center p-0 sm:items-center sm:p-4"
          : "items-end justify-center p-0 sm:items-center sm:p-4"
      }`}
    >
      {/* Backdrop click */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0"
      />

      <div
        className={`relative z-10 flex w-full flex-col overflow-hidden border-white/10 bg-[#0b0c0e] shadow-2xl ${maxWidthClass} ${
          fullScreenMobile
            ? "h-[100dvh] rounded-none border-0 sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:border"
            : "max-h-[92dvh] rounded-t-2xl border-t sm:max-h-[90vh] sm:rounded-2xl sm:border"
        }`}
      >
        {/* Sticky compact header */}
        <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0b0c0e]/95 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] backdrop-blur-xl sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                {title}
              </h2>
              {subtitle && (
                <p className="truncate text-xs text-zinc-400">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          {children}
        </div>

        {/* Sticky footer */}
        {footer && (
          <footer className="sticky bottom-0 z-10 shrink-0 border-t border-white/[0.08] bg-[#0b0c0e]/95 px-4 py-3.5 pb-safe backdrop-blur-xl sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
