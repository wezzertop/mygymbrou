"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { openStatusViewer } from "@/lib/status-events";

export interface ProfileAvatarWithStatusProps {
  userId?: string | null;
  name: string;
  avatarUrl?: string | null;
  viewerRole: "coach" | "student";
  size?: "sm" | "md" | "lg";
  /** Si true (por ej. avatar del menú de cuenta propio), ejecuta onOpenProfile directo y el menú incluye "Ver mi estado" */
  preferProfileAction?: boolean;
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
  preferProfileAction = false,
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

  const handleClick = (e: React.MouseEvent) => {
    if (stopPropagation) e.stopPropagation();

    // Cero fricción: si tiene estado autorizado y no es el botón del menú principal, abrir directo el estado
    if (!preferProfileAction && hasActiveStatus && userId) {
      openStatusViewer(userId);
      return;
    }

    if (onOpenProfile) {
      onOpenProfile();
    } else if (profileHref) {
      router.push(profileHref);
    }
  };

  const ringClass = hasActiveStatus
    ? hasUnseen
      ? "ring-2 ring-[#00FF90] ring-offset-2 ring-offset-[#0a0a0a] shadow-[0_0_12px_rgba(0,255,144,0.45)]"
      : "ring-2 ring-emerald-400/75 ring-offset-2 ring-offset-[#0a0a0a]"
    : "ring-1 ring-white/15 hover:ring-white/30";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={
        ariaLabel ||
        (hasActiveStatus && !preferProfileAction
          ? `Ver estado de ${name}`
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
  );
}
