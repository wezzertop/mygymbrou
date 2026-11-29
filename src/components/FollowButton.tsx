"use client";

import React from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui";

export interface FollowButtonProps {
  targetUserId?: string | null;
  actorRole?: "coach" | "student";
  size?: "sm" | "md";
  showCount?: boolean;
  className?: string;
}

export function FollowButton({
  targetUserId,
  actorRole,
  size = "sm",
  showCount = false,
  className = "",
}: FollowButtonProps) {
  const {
    authUserId,
    isDemoMode,
    coachProfile,
    studentProfile,
    isFollowing,
    toggleFollow,
    getFollowerCount,
  } = useApp();

  if (!targetUserId) return null;

  const viewerId =
    (!isDemoMode && authUserId) ||
    (actorRole === "coach" ? coachProfile.id : studentProfile.id) ||
    undefined;

  // No mostrar botón para seguirse a sí mismo
  if (viewerId && viewerId === targetUserId) return null;

  const following = isFollowing(targetUserId, viewerId);
  const followers = showCount ? getFollowerCount(targetUserId) : 0;

  return (
    <Button
      type="button"
      variant={following ? "secondary" : "emerald"}
      size={size}
      onClick={(e) => {
        e.stopPropagation();
        toggleFollow(targetUserId, actorRole);
      }}
      tooltip={
        following
          ? "Dejar de seguir (no afecta asesorías activas)"
          : "Seguir para ver sus estados de 24h y novedades"
      }
      className={
        following
          ? `border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 ${className}`
          : className
      }
    >
      {following ? (
        <UserCheck className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <UserPlus className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{following ? "Siguiendo" : "Seguir"}</span>
      {showCount && followers > 0 && (
        <span className="ml-0.5 rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] font-bold">
          {followers}
        </span>
      )}
    </Button>
  );
}
