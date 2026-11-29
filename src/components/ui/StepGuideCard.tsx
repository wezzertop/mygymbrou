"use client";

import React from "react";

export interface StepGuideItem {
  title: string;
  description?: string;
}

export interface StepGuideCardProps {
  heading?: string;
  steps: StepGuideItem[];
  className?: string;
}

/**
 * Bloque sobrio y claro de pasos breves (1, 2, 3) para orientar al coach
 * en los espacios libres sin saturar la interfaz.
 */
export function StepGuideCard({
  heading = "¿Cómo usar esta sección?",
  steps,
  className = "",
}: StepGuideCardProps) {
  return (
    <aside
      className={`rounded-2xl border border-white/[0.07] bg-[#0b0c0e] p-4 sm:p-5 ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
        {heading}
      </p>
      <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {steps.map((step, idx) => (
          <li key={step.title} className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-400">
              {idx + 1}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">{step.title}</p>
              {step.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                  {step.description}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
