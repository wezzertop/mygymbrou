"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, Users } from "lucide-react";

export interface StudentSelectorOption {
  value: string;
  label: string;
  subtitle?: string;
  avatarUrl?: string | null;
}

export interface StudentSelectorProps {
  value: string;
  onChange: (value: string) => void;
  options: StudentSelectorOption[];
  label?: string;
  placeholder?: string;
  allowAll?: boolean;
  allLabel?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Selector profesional de alumnos en Dark UI (reemplaza el <select> nativo del sistema).
 * Incluye avatar/iniciales, subtítulo, búsqueda automática (>4 alumnos) y cierre táctil.
 */
export function StudentSelector({
  value,
  onChange,
  options,
  label = "Alumno",
  placeholder = "Sin alumnos",
  allowAll = false,
  allLabel = "Todos los alumnos",
  compact = false,
  className = "",
}: StudentSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q))
    );
  }, [options, query]);

  const isAllSelected = allowAll && value === "all";
  const hasOptions = options.length > 0 || allowAll;

  const getInitials = (name: string) =>
    name
      .split(" ")
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={!hasOptions}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery("");
          setOpen((o) => !o);
        }}
        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border bg-[#0e0f12] text-left transition active:scale-[0.99] disabled:opacity-50 ${
          open
            ? "border-emerald-500/60 ring-1 ring-emerald-500/20"
            : "border-white/10 hover:border-white/20"
        } ${compact ? "h-9 px-2.5" : "h-11 px-3"}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {isAllSelected ? (
            <span
              className={`flex shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ${
                compact ? "h-6 w-6" : "h-7 w-7"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
            </span>
          ) : selectedOption?.avatarUrl ? (
            <img
              src={selectedOption.avatarUrl}
              alt={selectedOption.label}
              className={`shrink-0 rounded-full object-cover ring-1 ring-white/15 ${
                compact ? "h-6 w-6" : "h-7 w-7"
              }`}
            />
          ) : selectedOption ? (
            <span
              className={`flex shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-400 ${
                compact ? "h-6 w-6" : "h-7 w-7"
              }`}
            >
              {getInitials(selectedOption.label)}
            </span>
          ) : (
            <span
              className={`flex shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-500 ${
                compact ? "h-6 w-6" : "h-7 w-7"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
            </span>
          )}

          <div className="min-w-0">
            {!compact && label && (
              <span className="block text-[10px] font-medium leading-none text-zinc-500">
                {label}
              </span>
            )}
            <span
              className={`block truncate font-semibold leading-tight ${
                compact ? "text-xs" : "mt-0.5 text-xs sm:text-sm"
              } ${
                isAllSelected || selectedOption
                  ? "text-white"
                  : "text-zinc-500"
              }`}
            >
              {isAllSelected
                ? allLabel
                : selectedOption
                ? selectedOption.label
                : placeholder}
            </span>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
            open ? "rotate-180 text-emerald-400" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-50 mt-2 w-full min-w-[240px] overflow-hidden rounded-2xl border border-white/12 bg-[#111317] p-1.5 shadow-2xl"
        >
          {options.length > 4 && (
            <div className="relative mb-1.5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar alumno..."
                className="h-9 w-full rounded-xl border border-white/10 bg-[#08090b] pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-emerald-500/60"
              />
            </div>
          )}

          <div className="max-h-60 space-y-0.5 overflow-y-auto overscroll-contain">
            {allowAll && !query.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={isAllSelected}
                onClick={() => {
                  onChange("all");
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                  isAllSelected
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "text-zinc-200 hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-emerald-400">
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-xs font-semibold">
                    {allLabel}
                  </span>
                </div>
                {isAllSelected && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
              </button>
            )}

            {filteredOptions.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    active
                      ? "bg-emerald-500/15 text-white"
                      : "text-zinc-200 hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {opt.avatarUrl ? (
                      <img
                        src={opt.avatarUrl}
                        alt={opt.label}
                        className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-400">
                        {getInitials(opt.label)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {opt.label}
                      </p>
                      {opt.subtitle && (
                        <p className="truncate text-[11px] text-zinc-400">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  {active && (
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                </button>
              );
            })}

            {filteredOptions.length === 0 && (
              <p className="px-3 py-4 text-center text-xs text-zinc-500">
                No se encontraron alumnos.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
