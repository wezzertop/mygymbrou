"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Dumbbell,
  Plus,
  Sparkles,
  TrendingUp,
  Utensils,
  X,
} from "lucide-react";
import { subscribeFabSuppressed } from "@/components/ui";
import {
  openStatusComposer,
  openStudentRoutineBuilder,
} from "@/lib/status-events";

const STUDENT_FAB_PREFIXES = [
  "/student",
  "/student/workouts",
  "/student/diet",
  "/student/progress",
  "/student/calendar",
  "/student/appointments",
];

export function StudentQuickActionsFab() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [suppressed, setSuppressed] = useState(false);

  useEffect(() => {
    return subscribeFabSuppressed((isSuppressed) => {
      setSuppressed(isSuppressed);
      if (isSuppressed) setOpen(false);
    });
  }, []);

  const isVisible = STUDENT_FAB_PREFIXES.some((prefix) =>
    prefix === "/student"
      ? pathname === "/student"
      : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isVisible || suppressed) return null;

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-black/65 backdrop-blur-[2px]"
        />
      )}

      <div className="bottom-above-nav fixed right-4 z-40 flex flex-col items-end gap-2 lg:bottom-8 lg:right-8">
        {open && (
          <div className="flex flex-col items-end gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                if (pathname === "/student/workouts") {
                  openStudentRoutineBuilder();
                } else {
                  router.push("/student/workouts?create=1");
                }
              }}
              className="flex h-10 items-center gap-2.5 rounded-full border border-emerald-400/60 bg-emerald-500 px-4 text-xs font-bold text-zinc-950 shadow-xl transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4 shrink-0 stroke-[2.5]" />
              <span className="whitespace-nowrap">Crear rutina</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openStatusComposer();
              }}
              className="flex h-10 items-center gap-2.5 rounded-full border border-emerald-400/50 bg-[#0e0f12] px-4 text-xs font-semibold text-emerald-300 shadow-xl transition hover:bg-emerald-500/15"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#00FF90]" />
              <span className="whitespace-nowrap">Publicar estado (24h)</span>
            </button>

            <Link
              href="/student/workouts"
              onClick={() => setOpen(false)}
              className="flex h-10 items-center gap-2.5 rounded-full border border-white/15 bg-[#0e0f12] px-4 text-xs font-medium text-white shadow-xl transition hover:border-emerald-500/50 hover:bg-[#15171c]"
            >
              <Dumbbell className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="whitespace-nowrap">Mi Rutina</span>
            </Link>

            <Link
              href="/student/diet"
              onClick={() => setOpen(false)}
              className="flex h-10 items-center gap-2.5 rounded-full border border-white/15 bg-[#0e0f12] px-4 text-xs font-medium text-white shadow-xl transition hover:border-emerald-500/50 hover:bg-[#15171c]"
            >
              <Utensils className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="whitespace-nowrap">Mi Dieta</span>
            </Link>

            <Link
              href="/student/progress"
              onClick={() => setOpen(false)}
              className="flex h-10 items-center gap-2.5 rounded-full border border-white/15 bg-[#0e0f12] px-4 text-xs font-medium text-white shadow-xl transition hover:border-emerald-500/50 hover:bg-[#15171c]"
            >
              <TrendingUp className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="whitespace-nowrap">Mi Progreso</span>
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? "Cerrar acciones rápidas" : "Abrir acciones rápidas"}
          className={`flex h-12 w-12 items-center justify-center rounded-full shadow-2xl transition active:scale-95 ${
            open
              ? "bg-white text-zinc-950 hover:bg-zinc-200"
              : "bg-emerald-500 text-[#0a0a0a] hover:bg-emerald-400"
          }`}
        >
          {open ? (
            <X className="h-5 w-5" />
          ) : (
            <Plus className="h-5 w-5 stroke-[2.5]" />
          )}
        </button>
      </div>
    </>
  );
}
