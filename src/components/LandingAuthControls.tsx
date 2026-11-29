"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { IconButton, buttonClasses } from "@/components/ui";

export function LandingHeaderAuth() {
  const router = useRouter();
  const {
    hydrated,
    isDemoMode,
    authUserId,
    authUserRole,
    coachProfile,
    studentProfile,
    signOut,
  } = useApp();
  const [signingOut, setSigningOut] = useState(false);

  const isAuthenticated = hydrated && !isDemoMode && Boolean(authUserId);

  if (!isAuthenticated) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/auth?role=student"
          className={buttonClasses({ variant: "ghost", size: "sm" })}
        >
          <span className="sm:hidden">Entrar</span>
          <span className="hidden sm:inline">Iniciar sesión</span>
        </Link>
        <Link
          href="/auth/register-coach"
          className={buttonClasses({ variant: "primary", size: "sm" })}
        >
          Soy Coach
        </Link>
      </div>
    );
  }

  const isCoach = authUserRole !== "student";
  const activeProfile = isCoach ? coachProfile : studentProfile;
  const targetHref = isCoach ? "/coach" : "/student";
  const targetLabel = isCoach ? "Ir a mi Panel Coach" : "Ir a mi App Alumno";
  const roleLabel = isCoach ? "Coach" : "Alumno";
  const initials = (activeProfile.full_name || "MG")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const handleLogout = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    router.refresh();
  };

  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
      <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 sm:flex">
        {activeProfile.avatar_url ? (
          <img
            src={activeProfile.avatar_url}
            alt={activeProfile.full_name}
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
            {initials}
          </div>
        )}
        <span className="max-w-[110px] truncate text-xs font-medium text-zinc-200">
          {activeProfile.full_name.split(" ")[0]}
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title={roleLabel} />
      </div>

      <Link
        href={targetHref}
        className={buttonClasses({ variant: "emerald", size: "sm" })}
      >
        <span className="sm:hidden">{isCoach ? "Mi Panel" : "Mi App"}</span>
        <span className="hidden sm:inline">{targetLabel}</span>
      </Link>

      <IconButton
        label="Cerrar sesión"
        variant="secondary"
        size="icon"
        onClick={handleLogout}
        disabled={signingOut}
      >
        <LogOut className="h-4 w-4" />
      </IconButton>
    </div>
  );
}

export function LandingHeroAuthActions() {
  const {
    hydrated,
    isDemoMode,
    authUserId,
    authUserRole,
    coachProfile,
    studentProfile,
  } = useApp();

  const isAuthenticated = hydrated && !isDemoMode && Boolean(authUserId);

  if (isAuthenticated) {
    const isCoach = authUserRole !== "student";
    const activeProfile = isCoach ? coachProfile : studentProfile;
    const firstName = activeProfile.full_name?.split(" ")[0] || "de nuevo";

    return (
      <div className="space-y-4 pt-2">
        <p className="text-xs font-medium text-emerald-400">
          Sesión activa · {activeProfile.full_name} ({isCoach ? "Coach" : "Alumno"})
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href={isCoach ? "/coach" : "/student"}
            className={buttonClasses({ variant: "primary", size: "lg" })}
          >
            {isCoach
              ? `Ir a mi Panel Coach, ${firstName}`
              : `Ir a mi App Alumno, ${firstName}`}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={isCoach ? "/coach/students?invite=true" : "/student/workouts"}
            className={buttonClasses({ variant: "outline", size: "lg" })}
          >
            {isCoach ? "Invitar Alumno" : "Mi Entrenamiento de Hoy"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 pt-2 sm:w-auto sm:flex-row sm:items-center">
      <Link
        href="/auth/register-coach"
        className={buttonClasses({ variant: "primary", size: "lg" })}
      >
        Empezar gratis como Coach
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href="/auth/register-student"
        className={buttonClasses({ variant: "outline", size: "lg" })}
      >
        Soy Alumno · Registro gratis
      </Link>
    </div>
  );
}
