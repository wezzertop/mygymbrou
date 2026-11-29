"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, UserCircle2, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { openStatusViewer } from "@/lib/status-events";
import { useHideCoachFab } from "@/components/ui";

export interface ProfileAvatarWithStatusProps {
  userId?: string | null;
  name: string;
  avatarUrl?: string | null;
  viewerRole: "coach" | "student";
  size?: "sm" | "md" | "lg";
  profileActionLabel?: string;
  onOpenProfile?: () => void;
  profileHref?: string;
  stopPropagation?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-14 w-14 text-base",
};

export function ProfileAvatarWithStatus({
  userId,
  name,
  avatarUrl,
  viewerRole,
  size = "sm",
  profileActionLabel,
  onOpenProfile,
  profileHref,
  stopPropagation = false,
  className = "",
  ariaLabel,
}: ProfileAvatarWithStatusProps) {
  const router = useRouter();
  const {
    coachProfile,
    studentProfile,
    students,
    follows,
    statuses,
    authUserId,
    isDemoMode,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  useHideCoachFab(menuOpen);

  const currentProfile = viewerRole === "coach" ? coachProfile : studentProfile;
  const currentUserId =
    (!isDemoMode && authUserId) ||
    currentProfile.id ||
    (viewerRole === "coach" ? "coach-1" : "student-1");

  const isOwn = Boolean(userId && userId === currentUserId);

  // Strict privacy-aware check: only considers non-expired statuses the viewer is allowed to see
  const { hasActiveStatus, hasUnseen } = useMemo(() => {
    if (!userId) return { hasActiveStatus: false, hasUnseen: false };
    const nowIso = new Date().toISOString();

    const isLinked =
      isOwn ||
      students.some(
        (s) =>
          s.invite_status === "active" &&
          ((s.coach_id === currentUserId && s.student_id === userId) ||
            (s.student_id === currentUserId && s.coach_id === userId))
      ) ||
      (viewerRole === "student" && coachProfile.id === userId);

    const isFollower =
      isOwn ||
      follows.some(
        (f) => f.follower_id === currentUserId && f.following_id === userId
      );

    const visible = statuses.filter((s) => {
      if (s.author_id !== userId) return false;
      if (s.expires_at <= nowIso) return false;
      if (isOwn) return true;
      const vis = s.visibility || "linked_connections";
      if (vis === "private") return false;
      if (vis === "linked_connections") return isLinked;
      if (vis === "followers") return isFollower || isLinked;
      return false;
    });

    if (visible.length === 0) {
      return { hasActiveStatus: false, hasUnseen: false };
    }
    const unseen = visible.some((s) => !s.viewer_ids.includes(currentUserId));
    return { hasActiveStatus: true, hasUnseen: unseen };
  }, [
    userId,
    isOwn,
    statuses,
    students,
    follows,
    currentUserId,
    viewerRole,
    coachProfile.id,
  ]);

  const triggerProfileAction = () => {
    if (onOpenProfile) {
      onOpenProfile();
    } else if (profileHref) {
      router.push(profileHref);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (stopPropagation) e.stopPropagation();
    if (hasActiveStatus && userId) {
      setMenuOpen(true);
      return;
    }
    triggerProfileAction();
  };

  const ringClass = hasActiveStatus
    ? hasUnseen
      ? "ring-2 ring-[#00FF90] ring-offset-2 ring-offset-[#0a0a0a] shadow-[0_0_12px_rgba(0,255,144,0.45)]"
      : "ring-2 ring-emerald-400/75 ring-offset-2 ring-offset-[#0a0a0a]"
    : "ring-1 ring-white/15 hover:ring-white/30";

  const resolvedProfileLabel =
    profileActionLabel ||
    (isOwn ? "Ver opciones / Mi perfil" : "Ver perfil / expediente");

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={
          ariaLabel ||
          (hasActiveStatus
            ? `${name} tiene un estado activo — tocar para opciones`
            : `Abrir perfil de ${name}`)
        }
        className={`relative flex shrink-0 items-center justify-center rounded-full transition active:scale-95 ${SIZE_CLASSES[size]} ${ringClass} ${className}`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center rounded-full bg-white/[0.06] font-bold text-emerald-400">
            {(name || "U").slice(0, 2).toUpperCase()}
          </span>
        )}
      </button>

      {/* Dual-Option Smart Contextual Modal (only shown when active authorized status exists) */}
      {menuOpen && userId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Opciones de ${name}`}
          onClick={(e) => {
            if (stopPropagation) e.stopPropagation();
            setMenuOpen(false);
          }}
          className="fixed inset-0 z-[95] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-2 rounded-2xl border border-white/15 bg-[#0e0f12] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-1">
              <div className="flex min-w-0 items-center gap-2.5">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#00FF90]"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-300 ring-2 ring-[#00FF90]">
                    {(name || "U").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{name}</p>
                  <p className="text-[11px] text-emerald-400">Estado activo (24h)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openStatusViewer(userId);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-emerald-500/15 px-3.5 text-left text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/25"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#00FF90]" />
              <span>{isOwn ? "Ver mi estado" : "Ver estado"}</span>
            </button>

            {(onOpenProfile || profileHref) && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  triggerProfileAction();
                }}
                className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-white/10 bg-[#060607] px-3.5 text-left text-xs font-semibold text-white transition hover:border-white/25 hover:bg-white/[0.05]"
              >
                <UserCircle2 className="h-4 w-4 shrink-0 text-zinc-300" />
                <span>{resolvedProfileLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
