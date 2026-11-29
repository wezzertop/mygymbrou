"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ImagePlus,
  Loader2,
  Lock,
  Pause,
  Play,
  Plus,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  StatusBgStyle,
  StatusTag,
  StatusVisibility,
  UserStatus,
} from "@/types/database";
import { uploadStatusImage } from "@/lib/status-media";
import {
  Button,
  ResponsiveModal,
  UI_INPUT,
  useHideCoachFab,
} from "@/components/ui";

const STATUS_TAGS: { value: StatusTag; label: string }[] = [
  { value: "entreno", label: "Entreno" },
  { value: "comida", label: "Comida" },
  { value: "progreso", label: "Progreso" },
  { value: "tip", label: "Tip" },
  { value: "aviso", label: "Aviso" },
];

const VISIBILITY_OPTIONS: {
  value: StatusVisibility;
  shortLabel: string;
  coachLabel: string;
  studentLabel: string;
  descriptionCoach: string;
  descriptionStudent: string;
}[] = [
  {
    value: "linked_connections",
    shortLabel: "Vínculos",
    coachLabel: "Solo mis alumnos activos",
    studentLabel: "Solo mi coach vinculado",
    descriptionCoach: "Visible únicamente para alumnos con asesoría activa.",
    descriptionStudent: "Visible únicamente para tu coach activo vinculado.",
  },
  {
    value: "followers",
    shortLabel: "Seguidores",
    coachLabel: "Mis seguidores y alumnos",
    studentLabel: "Mis seguidores y coach",
    descriptionCoach: "Visible para quienes siguen tu perfil y tus alumnos activos.",
    descriptionStudent: "Visible para quienes te siguen y tu coach activo.",
  },
  {
    value: "private",
    shortLabel: "Solo yo",
    coachLabel: "Solo yo (Privado)",
    studentLabel: "Solo yo (Privado)",
    descriptionCoach: "Borrador o registro personal visible únicamente para ti.",
    descriptionStudent: "Registro personal visible únicamente para ti.",
  },
];

const BG_PRESETS: {
  id: StatusBgStyle;
  label: string;
  swatch: string;
  cardClass: string;
}[] = [
  {
    id: "emerald",
    label: "Esmeralda",
    swatch: "bg-emerald-500",
    cardClass:
      "bg-gradient-to-br from-[#06291b] via-[#0a1612] to-[#060607] border-emerald-500/30",
  },
  {
    id: "obsidian",
    label: "Obsidiana",
    swatch: "bg-zinc-700",
    cardClass:
      "bg-gradient-to-br from-[#16181f] via-[#0e0f12] to-[#060607] border-white/15",
  },
  {
    id: "carbon",
    label: "Carbón",
    swatch: "bg-slate-800",
    cardClass:
      "bg-gradient-to-br from-[#0d1421] via-[#0a0d14] to-[#060607] border-slate-500/30",
  },
  {
    id: "amber",
    label: "Energía",
    swatch: "bg-amber-500",
    cardClass:
      "bg-gradient-to-br from-[#2b1e08] via-[#15110a] to-[#060607] border-amber-500/30",
  },
  {
    id: "cyan",
    label: "Enfoque",
    swatch: "bg-cyan-500",
    cardClass:
      "bg-gradient-to-br from-[#072630] via-[#0a1317] to-[#060607] border-cyan-500/30",
  },
];

function getBgCardClass(style: StatusBgStyle): string {
  return (
    BG_PRESETS.find((p) => p.id === style)?.cardClass || BG_PRESETS[0].cardClass
  );
}

function VisibilityIcon({
  visibility,
  className = "h-3.5 w-3.5",
}: {
  visibility: StatusVisibility;
  className?: string;
}) {
  if (visibility === "private") return <Lock className={className} />;
  if (visibility === "followers") return <Users className={className} />;
  return <Shield className={className} />;
}

function getVisibilityShortLabel(visibility?: StatusVisibility): string {
  return (
    VISIBILITY_OPTIONS.find((v) => v.value === visibility)?.shortLabel ||
    "Vínculos"
  );
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Ahora";
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  return `Hace ${hrs} h`;
}

function formatTimeRemaining(expiresIso: string): string {
  const diffMs = new Date(expiresIso).getTime() - Date.now();
  if (diffMs <= 0) return "Expirado";
  const hrs = Math.ceil(diffMs / 3600000);
  if (hrs <= 1) return "Expira pronto";
  return `Vigente ${hrs}h`;
}

function getTagLabel(tag?: StatusTag): string | null {
  if (!tag) return null;
  return STATUS_TAGS.find((t) => t.value === tag)?.label || tag;
}

interface AuthorGroup {
  author_id: string;
  author_name: string;
  author_avatar?: string;
  author_role: "coach" | "student";
  items: UserStatus[];
  hasUnseen: boolean;
}

export function StatusStoriesBar({
  viewerRole,
}: {
  viewerRole: "coach" | "student";
}) {
  const {
    coachProfile,
    studentProfile,
    directoryCoaches,
    students,
    follows,
    statuses,
    authUserId,
    isDemoMode,
    createStatus,
    updateStatusVisibility,
    deleteStatus,
    markStatusViewed,
  } = useApp();

  const currentProfile = viewerRole === "coach" ? coachProfile : studentProfile;
  const currentUserId =
    (!isDemoMode && authUserId) ||
    currentProfile.id ||
    (viewerRole === "coach" ? "coach-1" : "student-1");

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [kind, setKind] = useState<"image" | "text">("text");
  const [caption, setCaption] = useState("");
  const [tag, setTag] = useState<StatusTag | undefined>(undefined);
  const [bgStyle, setBgStyle] = useState<StatusBgStyle>("emerald");
  const [visibility, setVisibility] =
    useState<StatusVisibility>("linked_connections");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Viewer state
  const [activeAuthorIdx, setActiveAuthorIdx] = useState<number | null>(null);
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useHideCoachFab(composerOpen || manageOpen || activeAuthorIdx !== null);

  // Resolve viewer display name for own statuses
  const resolveViewerName = (viewerId: string): string => {
    if (viewerId === currentUserId) return "Tú";
    const st = students.find((s) => s.student_id === viewerId);
    if (st) return st.invited_name;
    const dc = directoryCoaches.find((c) => c.id === viewerId);
    if (dc) return dc.full_name;
    if (coachProfile.id === viewerId) return coachProfile.full_name;
    if (studentProfile.id === viewerId) return studentProfile.full_name;
    return "Usuario conectado";
  };

  // Filter active (<24h) statuses enforcing granular visibility rules matching DB RLS
  const authorGroups = useMemo<AuthorGroup[]>(() => {
    const nowIso = new Date().toISOString();
    const followedIds = new Set(
      follows
        .filter((f) => f.follower_id === currentUserId)
        .map((f) => f.following_id)
    );
    const activeCoachingIds = new Set<string>();
    if (viewerRole === "coach") {
      students
        .filter((s) => s.invite_status === "active" && s.student_id)
        .forEach((s) => activeCoachingIds.add(s.student_id!));
    } else {
      const rel = students.find(
        (s) => s.student_id === currentUserId && s.invite_status === "active"
      );
      if (rel?.coach_id) activeCoachingIds.add(rel.coach_id);
      if (coachProfile.id) activeCoachingIds.add(coachProfile.id);
    }

    const visibleStatuses = statuses
      .filter((s) => {
        if (s.expires_at <= nowIso) return false;
        if (s.author_id === currentUserId) return true;
        const vis = s.visibility || "linked_connections";
        if (vis === "private") return false;
        if (vis === "linked_connections") {
          return activeCoachingIds.has(s.author_id);
        }
        if (vis === "followers") {
          return (
            followedIds.has(s.author_id) || activeCoachingIds.has(s.author_id)
          );
        }
        return false;
      })
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

    const map = new Map<string, AuthorGroup>();
    for (const st of visibleStatuses) {
      const existing = map.get(st.author_id);
      const unseen = !st.viewer_ids.includes(currentUserId);
      if (existing) {
        existing.items.push(st);
        if (unseen) existing.hasUnseen = true;
      } else {
        map.set(st.author_id, {
          author_id: st.author_id,
          author_name: st.author_name,
          author_avatar: st.author_avatar,
          author_role: st.author_role,
          items: [st],
          hasUnseen: unseen,
        });
      }
    }

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (a.author_id === currentUserId) return -1;
      if (b.author_id === currentUserId) return 1;
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      const aLatest = a.items[a.items.length - 1]?.created_at || "";
      const bLatest = b.items[b.items.length - 1]?.created_at || "";
      return bLatest.localeCompare(aLatest);
    });
    return list;
  }, [statuses, follows, students, currentUserId, viewerRole, coachProfile.id]);

  const ownGroupIdx = authorGroups.findIndex(
    (g) => g.author_id === currentUserId
  );
  const ownStatuses = ownGroupIdx >= 0 ? authorGroups[ownGroupIdx].items : [];
  const activeGroup =
    activeAuthorIdx !== null ? authorGroups[activeAuthorIdx] || null : null;
  const activeStatus = activeGroup
    ? activeGroup.items[activeItemIdx] || null
    : null;

  useEffect(() => {
    if (activeStatus && !activeStatus.viewer_ids.includes(currentUserId)) {
      markStatusViewed(activeStatus.id, currentUserId);
    }
  }, [activeStatus, currentUserId, markStatusViewed]);

  useEffect(() => {
    if (activeAuthorIdx === null || !activeStatus || paused) return;
    setProgress(0);
    const durationMs = 6000;
    const stepMs = 60;
    let elapsed = 0;

    const timer = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (elapsed >= durationMs) {
        clearInterval(timer);
        const currentGrp = authorGroups[activeAuthorIdx];
        if (currentGrp && activeItemIdx < currentGrp.items.length - 1) {
          setActiveItemIdx((i) => i + 1);
        } else if (activeAuthorIdx < authorGroups.length - 1) {
          setActiveAuthorIdx((a) => (a !== null ? a + 1 : null));
          setActiveItemIdx(0);
        } else {
          setActiveAuthorIdx(null);
          setActiveItemIdx(0);
        }
      }
    }, stepMs);

    return () => clearInterval(timer);
  }, [activeAuthorIdx, activeItemIdx, activeStatus, paused, authorGroups]);

  useEffect(() => {
    if (activeAuthorIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveAuthorIdx(null);
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const goNext = () => {
    if (activeAuthorIdx === null || !activeGroup) return;
    if (activeItemIdx < activeGroup.items.length - 1) {
      setActiveItemIdx(activeItemIdx + 1);
    } else if (activeAuthorIdx < authorGroups.length - 1) {
      setActiveAuthorIdx(activeAuthorIdx + 1);
      setActiveItemIdx(0);
    } else {
      setActiveAuthorIdx(null);
      setActiveItemIdx(0);
    }
  };

  const goPrev = () => {
    if (activeAuthorIdx === null) return;
    if (activeItemIdx > 0) {
      setActiveItemIdx(activeItemIdx - 1);
    } else if (activeAuthorIdx > 0) {
      const prevGrp = authorGroups[activeAuthorIdx - 1];
      setActiveAuthorIdx(activeAuthorIdx - 1);
      setActiveItemIdx(Math.max(0, prevGrp.items.length - 1));
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setComposerError(null);
    setUploading(true);
    try {
      const url = await uploadStatusImage(file, currentUserId, isDemoMode);
      setMediaUrl(url);
      setKind("image");
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : "No se pudo cargar la imagen."
      );
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError(null);
    if (kind === "image" && !mediaUrl) {
      setComposerError("Selecciona una foto para publicar un estado con imagen.");
      return;
    }
    if (kind === "text" && !caption.trim()) {
      setComposerError("Escribe un mensaje breve para tu estado.");
      return;
    }

    createStatus({
      kind,
      media_url: kind === "image" ? mediaUrl || undefined : undefined,
      caption: caption.trim() || undefined,
      tag,
      bg_style: bgStyle,
      visibility,
      role: viewerRole,
    });

    setCaption("");
    setTag(undefined);
    setMediaUrl(null);
    setKind("text");
    setComposerOpen(false);
  };

  const handleDeleteActive = () => {
    if (!activeStatus || !activeGroup) return;
    const idToDelete = activeStatus.id;
    const remainingInGroup = activeGroup.items.length - 1;
    deleteStatus(idToDelete);
    if (remainingInGroup <= 0) {
      setActiveAuthorIdx(null);
      setActiveItemIdx(0);
    } else {
      setActiveItemIdx((i) => Math.max(0, Math.min(i, remainingInGroup - 1)));
    }
  };

  const otherGroups = authorGroups.filter((g) => g.author_id !== currentUserId);
  const ownGroup = ownGroupIdx >= 0 ? authorGroups[ownGroupIdx] : null;

  return (
    <>
      <section
        aria-label="Estados de 24 horas"
        className="rounded-2xl border border-white/[0.08] bg-[#0e0f12] px-3.5 py-3 sm:px-4 sm:py-3.5"
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <h2 className="text-xs font-semibold tracking-tight text-white sm:text-sm">
              Estados 24h
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {ownStatuses.length > 0 && (
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
              >
                <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
                <span>Privacidad ({ownStatuses.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setComposerError(null);
                setComposerOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Plus className="h-3.5 w-3.5" />
              Publicar
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex items-start gap-3 overflow-x-auto pb-0.5">
          {/* Own Status Ring / Add Button */}
          <div className="flex w-[64px] shrink-0 flex-col items-center gap-1">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (ownGroup && ownGroupIdx >= 0) {
                    setActiveAuthorIdx(ownGroupIdx);
                    setActiveItemIdx(0);
                    setPaused(false);
                  } else {
                    setComposerError(null);
                    setComposerOpen(true);
                  }
                }}
                className={`flex h-13 w-13 items-center justify-center rounded-full p-[2.5px] transition active:scale-95 ${
                  ownGroup
                    ? "bg-gradient-to-tr from-[#00FF90] via-emerald-400 to-teal-300"
                    : "border border-dashed border-white/25 bg-[#060607] hover:border-emerald-400/60"
                }`}
              >
                {currentProfile.avatar_url ? (
                  <img
                    src={currentProfile.avatar_url}
                    alt="Tu estado"
                    className="h-full w-full rounded-full border-2 border-[#0e0f12] object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-[#0e0f12] bg-white/[0.06] text-xs font-bold text-emerald-400">
                    {(currentProfile.full_name || "Tú").slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label="Crear nuevo estado 24h"
                onClick={() => {
                  setComposerError(null);
                  setComposerOpen(true);
                }}
                className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0e0f12] bg-emerald-400 text-zinc-950 shadow transition hover:bg-emerald-300"
              >
                <Plus className="h-3 w-3 stroke-[2.75]" />
              </button>
            </div>
            <span className="w-full truncate text-center text-[11px] font-medium text-zinc-300">
              {ownGroup ? "Tu estado" : "Agregar"}
            </span>
          </div>

          {/* Followed / Active Coaching Users' Statuses */}
          {otherGroups.map((group) => {
            const idx = authorGroups.findIndex(
              (g) => g.author_id === group.author_id
            );
            const firstName = group.author_name.split(" ")[0];
            return (
              <button
                key={group.author_id}
                type="button"
                onClick={() => {
                  setActiveAuthorIdx(idx);
                  setActiveItemIdx(0);
                  setPaused(false);
                }}
                className="flex w-[64px] shrink-0 flex-col items-center gap-1 transition active:scale-95"
              >
                <span
                  className={`flex h-13 w-13 items-center justify-center rounded-full p-[2.5px] ${
                    group.hasUnseen
                      ? "bg-gradient-to-tr from-[#00FF90] via-emerald-400 to-cyan-400"
                      : "bg-white/20"
                  }`}
                >
                  {group.author_avatar ? (
                    <img
                      src={group.author_avatar}
                      alt={group.author_name}
                      className="h-full w-full rounded-full border-2 border-[#0e0f12] object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-[#0e0f12] bg-[#14161a] text-xs font-bold text-emerald-300">
                      {group.author_name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center text-[11px] font-medium text-zinc-300">
                  {firstName}
                </span>
              </button>
            );
          })}

          {otherGroups.length === 0 && !ownGroup && (
            <div className="flex min-h-[52px] flex-1 items-center rounded-xl border border-dashed border-white/[0.08] bg-[#060607]/60 px-3.5 py-2 text-xs text-zinc-400">
              Comparte un avance, comida o aviso rápido con control de privacidad (24h).
            </div>
          )}
        </div>
      </section>

      {/* COMPOSER MODAL */}
      <ResponsiveModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title="Nuevo Estado (24h)"
        subtitle="Elige quién puede verlo. Expira automáticamente a las 24 horas."
        icon={<Sparkles className="h-5 w-5 text-emerald-400" />}
        maxWidthClass="sm:max-w-lg"
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setComposerOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="status-composer-form"
              variant="emerald"
              size="md"
              disabled={uploading}
            >
              <Send className="h-4 w-4" />
              Publicar (24h)
            </Button>
          </div>
        }
      >
        <form
          id="status-composer-form"
          onSubmit={handlePublish}
          className="space-y-4"
        >
          {/* Mode Switcher: Texto vs Foto */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#060607] p-1">
            <button
              type="button"
              onClick={() => setKind("text")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                kind === "text"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              Tarjeta de texto
            </button>
            <button
              type="button"
              onClick={() => setKind("image")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                kind === "image"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Foto + texto
            </button>
          </div>

          {composerError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {composerError}
            </div>
          )}

          {/* Audience / Privacy Selector */}
          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#060607] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200">
                ¿Quién puede ver este estado?
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <VisibilityIcon visibility={visibility} className="h-3 w-3" />
                {getVisibilityShortLabel(visibility)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {VISIBILITY_OPTIONS.map((opt) => {
                const active = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisibility(opt.value)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition ${
                      active
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold"
                        : "border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
                    }`}
                  >
                    <VisibilityIcon visibility={opt.value} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-zinc-400">
              {viewerRole === "coach"
                ? VISIBILITY_OPTIONS.find((v) => v.value === visibility)
                    ?.descriptionCoach
                : VISIBILITY_OPTIONS.find((v) => v.value === visibility)
                    ?.descriptionStudent}
            </p>
          </div>

          {/* Live Preview */}
          {kind === "text" ? (
            <div className="space-y-3">
              <div
                className={`flex min-h-[160px] flex-col items-center justify-center rounded-2xl border p-5 text-center ${getBgCardClass(
                  bgStyle
                )}`}
              >
                {tag && (
                  <span className="mb-2.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    {getTagLabel(tag)}
                  </span>
                )}
                <p className="max-w-sm whitespace-pre-wrap text-base font-semibold leading-relaxed text-white sm:text-lg">
                  {caption.trim() || "Escribe aquí tu actualización de hoy..."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-zinc-400">
                  Fondo:
                </span>
                <div className="flex items-center gap-2">
                  {BG_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      onClick={() => setBgStyle(preset.id)}
                      className={`h-6 w-6 rounded-full ${preset.swatch} transition ${
                        bgStyle === preset.id
                          ? "ring-2 ring-white ring-offset-2 ring-offset-[#0e0f12]"
                          : "opacity-65 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImagePick}
                className="hidden"
              />
              {mediaUrl ? (
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black">
                  <img
                    src={mediaUrl}
                    alt="Vista previa de estado"
                    className="max-h-64 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-2.5 right-2.5 inline-flex h-8 items-center gap-1.5 rounded-xl bg-black/75 px-3 text-xs font-semibold text-white backdrop-blur hover:bg-black"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-emerald-400" />
                    Cambiar foto
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 bg-[#060607] p-6 text-center transition hover:border-emerald-500/50"
                >
                  {uploading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                  ) : (
                    <ImagePlus className="h-7 w-7 text-emerald-400" />
                  )}
                  <p className="text-xs font-semibold text-white">
                    {uploading
                      ? "Optimizando imagen..."
                      : "Toca para subir una foto (JPG, PNG, WEBP)"}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Máximo 8 MB · Archivo privado con vigencia de 24h
                  </p>
                </button>
              )}
            </div>
          )}

          {/* Caption / Text input */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              {kind === "image" ? "Pie de foto (opcional)" : "Mensaje del estado *"}
            </label>
            <textarea
              rows={3}
              maxLength={240}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                kind === "image"
                  ? "Ej. Entreno de espalda terminado o comida post-entreno..."
                  : "Ej. Hoy toca pierna fuerte. Recuerda hidratarte y anotar tus pesos."
              }
              className={UI_INPUT.textarea}
            />
            <p className="mt-1 text-right text-[11px] text-zinc-500">
              {caption.length}/240
            </p>
          </div>

          {/* Optional Tag Chips */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-zinc-300">
              Etiqueta rápida (opcional)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TAGS.map((t) => {
                const selected = tag === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setTag(selected ? undefined : t.value)}
                    className={`h-8 rounded-full px-3 text-xs font-medium transition ${
                      selected
                        ? "bg-emerald-500 text-zinc-950 font-semibold"
                        : "border border-white/10 bg-[#060607] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </ResponsiveModal>

      {/* MANAGE MY STATUSES & PRIVACY MODAL */}
      <ResponsiveModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        title="Control y Privacidad de Mis Estados"
        subtitle="Cambia quién puede ver cada estado activo, revisa vistas o elimínalo."
        icon={<Shield className="h-5 w-5 text-emerald-400" />}
        maxWidthClass="sm:max-w-lg"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setManageOpen(false)}
            >
              Cerrar
            </Button>
            <Button
              type="button"
              variant="emerald"
              size="md"
              onClick={() => {
                setManageOpen(false);
                setComposerError(null);
                setComposerOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Nuevo estado
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {ownStatuses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-6 text-center text-xs text-zinc-400">
              No tienes estados activos en las últimas 24 horas.
            </div>
          ) : (
            ownStatuses.map((st) => {
              const otherViewers = st.viewer_ids.filter(
                (vid) => vid !== currentUserId
              );
              return (
                <div
                  key={st.id}
                  className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#060607] p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      {st.kind === "image" && st.media_url ? (
                        <img
                          src={st.media_url}
                          alt="Estado"
                          className="h-12 w-12 shrink-0 rounded-xl border border-white/10 object-cover"
                        />
                      ) : (
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-[10px] font-bold text-white ${getBgCardClass(
                            st.bg_style
                          )}`}
                        >
                          TXT
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-xs font-medium text-white">
                          {st.caption || "Estado con imagen"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {formatRelativeTime(st.created_at)} ·{" "}
                          {formatTimeRemaining(st.expires_at)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="Eliminar estado"
                      onClick={() => deleteStatus(st.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* 1-tap visibility switcher */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {VISIBILITY_OPTIONS.map((opt) => {
                      const active =
                        (st.visibility || "linked_connections") === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateStatusVisibility(st.id, opt.value)}
                          className={`flex h-8 items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-medium transition ${
                            active
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold"
                              : "border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
                          }`}
                        >
                          <VisibilityIcon
                            visibility={opt.value}
                            className="h-3 w-3 shrink-0"
                          />
                          <span className="truncate">{opt.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Viewers list */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2 text-[11px] text-zinc-400">
                    <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      {otherViewers.length}{" "}
                      {otherViewers.length === 1 ? "persona vio" : "personas vieron"} esto
                    </span>
                    {otherViewers.length > 0 && (
                      <span className="text-zinc-300">
                        · {otherViewers.slice(0, 4).map(resolveViewerName).join(", ")}
                        {otherViewers.length > 4
                          ? ` +${otherViewers.length - 4}`
                          : ""}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ResponsiveModal>

      {/* FULLSCREEN STATUS VIEWER MODAL */}
      {activeGroup && activeStatus && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Estado de ${activeGroup.author_name}`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-xl sm:p-6"
        >
          <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0a0b0e] sm:h-[82vh] sm:max-h-[760px] sm:max-w-[420px] sm:rounded-3xl sm:border sm:border-white/15 sm:shadow-2xl">
            {/* Segmented Progress Bar */}
            <div className="z-20 flex gap-1 px-3 pt-3">
              {activeGroup.items.map((item, idx) => {
                const widthPct =
                  idx < activeItemIdx
                    ? 100
                    : idx === activeItemIdx
                    ? progress
                    : 0;
                return (
                  <div
                    key={item.id}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-[width] duration-75"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Header: Author + Time + Controls */}
            <div className="z-20 flex items-center justify-between gap-2 px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                {activeGroup.author_avatar ? (
                  <img
                    src={activeGroup.author_avatar}
                    alt={activeGroup.author_name}
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/20"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                    {activeGroup.author_name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-white">
                      {activeGroup.author_name}
                    </p>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      {activeGroup.author_role === "coach" ? "Coach" : "Alumno"}
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(activeStatus.created_at)} ·{" "}
                    {formatTimeRemaining(activeStatus.expires_at)}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Reanudar" : "Pausar"}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  {paused ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
                {activeStatus.author_id === currentUserId && (
                  <button
                    type="button"
                    onClick={handleDeleteActive}
                    aria-label="Eliminar estado"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/20 text-rose-300 transition hover:bg-rose-500/35"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveAuthorIdx(null)}
                  aria-label="Cerrar visor"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Main Content Body with Left/Right Tap Navigation */}
            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6">
              <button
                type="button"
                aria-label="Estado anterior"
                onClick={goPrev}
                className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer"
              />
              <button
                type="button"
                aria-label="Siguiente estado"
                onClick={goNext}
                className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-pointer"
              />

              {activeStatus.kind === "image" && activeStatus.media_url ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3">
                  <img
                    src={activeStatus.media_url}
                    alt={activeStatus.caption || "Estado 24h"}
                    className="max-h-[65dvh] w-full rounded-2xl object-contain"
                  />
                  {(activeStatus.tag || activeStatus.caption) && (
                    <div className="w-full rounded-2xl border border-white/10 bg-black/65 px-4 py-3 text-center backdrop-blur">
                      {activeStatus.tag && (
                        <span className="mb-1 inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          {getTagLabel(activeStatus.tag)}
                        </span>
                      )}
                      {activeStatus.caption && (
                        <p className="text-xs leading-relaxed text-zinc-100 sm:text-sm">
                          {activeStatus.caption}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`flex min-h-[260px] w-full flex-col items-center justify-center rounded-3xl border p-7 text-center ${getBgCardClass(
                    activeStatus.bg_style
                  )}`}
                >
                  {activeStatus.tag && (
                    <span className="mb-3 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                      {getTagLabel(activeStatus.tag)}
                    </span>
                  )}
                  <p className="whitespace-pre-wrap text-lg font-semibold leading-relaxed text-white sm:text-xl">
                    {activeStatus.caption}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={goPrev}
                aria-label="Anterior"
                className="absolute left-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/80 sm:flex"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Siguiente"
                className="absolute right-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/80 sm:flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Footer: View Counter + Quick Privacy Management for Author */}
            <div className="z-20 flex items-center justify-between gap-2 border-t border-white/[0.08] bg-black/50 px-4 py-3 text-xs text-zinc-400">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 text-emerald-400" />
                  {activeStatus.viewer_ids.length}{" "}
                  {activeStatus.viewer_ids.length === 1 ? "vista" : "vistas"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-zinc-200">
                  <VisibilityIcon
                    visibility={activeStatus.visibility || "linked_connections"}
                    className="h-3 w-3 text-emerald-400"
                  />
                  {getVisibilityShortLabel(activeStatus.visibility)}
                </span>
              </div>

              {activeStatus.author_id === currentUserId ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuthorIdx(null);
                    setManageOpen(true);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:underline"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Privacidad
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">
                  MiGymBrou · 24h
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
