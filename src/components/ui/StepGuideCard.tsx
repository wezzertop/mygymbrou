"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, HelpCircle, Sparkles, X } from "lucide-react";

export interface StepGuideItem {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

export interface StepGuideCardProps {
  /** Identificador único para recordar si el usuario ocultó esta guía */
  storageKey: string;
  heading?: string;
  steps: StepGuideItem[];
  className?: string;
}

const STORAGE_PREFIX = "migymbrou_guide_hidden_v1_";

/**
 * Guía visual compacta de pasos (1 -> 2 -> 3) ubicada en la parte superior.
 * Se puede ocultar en 1 toque y persiste en localStorage para no molestar al usuario.
 */
export function StepGuideCard({
  storageKey,
  heading = "Guía rápida",
  steps,
  className = "",
}: StepGuideCardProps) {
  const [hydrated, setHydrated] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
      if (saved === "1") {
        setHidden(true);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  const handleToggle = (nextHidden: boolean) => {
    setHidden(nextHidden);
    try {
      if (nextHidden) {
        window.localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, "1");
      } else {
        window.localStorage.removeItem(`${STORAGE_PREFIX}${storageKey}`);
      }
    } catch {
      // ignore storage errors
    }
  };

  if (!hydrated) return null;

  if (hidden) {
    return (
      <div className={`flex justify-end ${className}`}>
        <button
          type="button"
          onClick={() => handleToggle(false)}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-zinc-400 transition hover:border-emerald-500/35 hover:text-emerald-300"
        >
          <HelpCircle className="h-3.5 w-3.5 text-emerald-400" />
          Ver guía rápida
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.07] via-[#0d0e11] to-[#0b0c0e] p-3.5 sm:p-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          {heading}
        </p>
        <button
          type="button"
          onClick={() => handleToggle(true)}
          aria-label="Ocultar guía rápida"
          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
        >
          <span>Ocultar</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <ol className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {steps.map((step, idx) => (
          <li
            key={step.title}
            className="relative flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#08090b]/85 p-3"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              {step.icon || (
                <span className="text-sm font-bold">{idx + 1}</span>
              )}
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-extrabold text-zinc-950">
                {idx + 1}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {step.title}
              </p>
              {step.description && (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-400">
                  {step.description}
                </p>
              )}
            </div>

            {idx < steps.length - 1 && (
              <ArrowRight
                aria-hidden="true"
                className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 rounded-full bg-[#0b0c0e] p-0.5 text-emerald-500/70 sm:block"
              />
            )}
          </li>
        ))}
      </ol>
    </aside>
  );
}
