"use client";

import React, { useEffect } from "react";
import {
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Hash,
  X,
} from "lucide-react";
import { CoachCertification } from "@/types/database";
import { ResponsiveModal, buttonClasses } from "@/components/ui";

const CATEGORY_LABELS: Record<CoachCertification["category"], string> = {
  entrenamiento: "Entrenamiento",
  nutricion: "Nutrición",
  salud: "Salud / Antropometría",
  especialidad: "Especialidad",
};

export function DiplomaViewerModal({
  certification,
  coachName,
  onClose,
}: {
  certification: CoachCertification | null;
  coachName?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!certification) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [certification, onClose]);

  if (!certification) return null;

  const isPdf =
    certification.file_type === "pdf" ||
    certification.file_name.toLowerCase().endsWith(".pdf") ||
    certification.file_url.startsWith("data:application/pdf");

  return (
    <ResponsiveModal
      open={Boolean(certification)}
      onClose={onClose}
      title={certification.title}
      subtitle={`${certification.institution} · Año ${certification.issue_year}${
        certification.credential_id ? ` · #${certification.credential_id}` : ""
      }`}
      maxWidthClass="sm:max-w-3xl"
      footer={
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-400">
            <FileText className="h-4 w-4 shrink-0 text-cyan-400" />
            <span className="truncate font-mono text-[11px] text-zinc-300">
              {certification.file_name}
            </span>
            {coachName && (
              <span className="hidden shrink-0 text-zinc-500 sm:inline">
                · Coach: {coachName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={certification.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "outline", size: "sm", className: "flex-1 sm:flex-none" })}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir
            </a>
            <a
              href={certification.file_url}
              download={certification.file_name}
              className={buttonClasses({ variant: "primary", size: "sm", className: "flex-1 sm:flex-none" })}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="sm:hidden">Descargar</span>
              <span className="hidden sm:inline">Descargar Archivo</span>
            </a>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <BadgeCheck className="h-3.5 w-3.5" />
            Archivo Certificado
          </span>
          <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
            {CATEGORY_LABELS[certification.category]}
          </span>
        </div>

        {isPdf ? (
          <div className="space-y-3">
            <iframe
              src={certification.file_url}
              title={certification.title}
              className="h-[60dvh] w-full rounded-xl border border-white/[0.08] bg-[#0e0f12]"
            />
            <p className="text-center text-xs text-zinc-400">
              Si tu navegador bloquea la vista previa del PDF, usa el botón de
              descarga o abrir en nueva pestaña.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center">
            <img
              src={certification.file_url}
              alt={certification.title}
              className="max-h-[65dvh] w-auto rounded-xl border border-white/[0.08] object-contain shadow-xl"
            />
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}
