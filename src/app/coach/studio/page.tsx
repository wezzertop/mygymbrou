"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Crown,
  Dumbbell,
  Library,
  Lock,
  Palette,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Utensils,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPlanCapabilities } from "@/lib/saas-plans";
import type {
  StudioAnalyticsSummary,
  StudioMember,
  StudioMemberRole,
} from "@/types/database";

type StudioTab = "team" | "library" | "branding" | "analytics";

interface SharedWorkoutRow {
  id: string;
  coach_id: string;
  title: string;
  goal?: string | null;
  level?: string | null;
  author_name: string;
  created_at: string;
}

interface SharedDietRow {
  id: string;
  coach_id: string;
  title: string;
  daily_calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fats_g?: number;
  image_url?: string | null;
  author_name: string;
  created_at: string;
}

export default function CoachStudioPage() {
  const {
    coachProfile,
    students,
    workouts,
    nutritionPlans,
    appointments,
    assessments,
    workoutLogs,
    updateCoachProfile,
    isDemoMode,
  } = useApp();

  const caps = getPlanCapabilities(coachProfile.saas_plan_tier);
  const [activeTab, setActiveTab] = useState<StudioTab>("team");
  const [loading, setLoading] = useState(true);
  const [hasStudioAccess, setHasStudioAccess] = useState(
    caps.canShareTeamLibrary
  );
  const [isOwner, setIsOwner] = useState(true);
  const [members, setMembers] = useState<StudioMember[]>([]);
  const [sharedWorkouts, setSharedWorkouts] = useState<SharedWorkoutRow[]>([]);
  const [sharedDiets, setSharedDiets] = useState<SharedDietRow[]>([]);
  const [analytics, setAnalytics] = useState<StudioAnalyticsSummary | null>(
    null
  );

  // Branding state
  const [studioName, setStudioName] = useState(
    coachProfile.studio_name || coachProfile.brand_name || coachProfile.full_name
  );
  const [studioLogoUrl, setStudioLogoUrl] = useState(
    coachProfile.studio_logo_url || coachProfile.avatar_url || ""
  );
  const [studioColor, setStudioColor] = useState(
    coachProfile.studio_primary_color || "#10b981"
  );

  // Add coach form
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StudioMemberRole>("coach");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const loadStudio = useCallback(async () => {
    setLoading(true);
    try {
      if (isDemoMode) {
        setHasStudioAccess(caps.canShareTeamLibrary);
        setSharedWorkouts(
          workouts
            .filter((w) => w.is_template)
            .map((w) => ({
              id: w.id,
              coach_id: w.coach_id,
              title: w.title,
              goal: w.goal,
              level: w.level,
              author_name: coachProfile.full_name,
              created_at: w.created_at,
            }))
        );
        setSharedDiets(
          nutritionPlans
            .filter((d) => d.is_template)
            .map((d) => ({
              id: d.id,
              coach_id: d.coach_id,
              title: d.title,
              daily_calories: d.daily_calories,
              protein_g: d.protein_g,
              carbs_g: d.carbs_g,
              fats_g: d.fats_g,
              image_url: d.image_url,
              author_name: coachProfile.full_name,
              created_at: d.created_at,
            }))
        );
        const activeSt = students.filter((s) => s.invite_status === "active");
        setAnalytics({
          total_coaches: 1 + members.length,
          max_coaches: caps.maxCoaches,
          total_students: students.length,
          active_students: activeSt.length,
          scheduled_appointments: appointments.filter(
            (a) => a.status === "scheduled"
          ).length,
          total_assessments: assessments.length,
          completed_sessions_30d: workoutLogs.length,
          shared_workout_templates: workouts.filter((w) => w.is_template).length,
          shared_diet_templates: nutritionPlans.filter((d) => d.is_template)
            .length,
          coaches_breakdown: [
            {
              coach_id: coachProfile.id,
              coach_name: coachProfile.full_name,
              role: "owner",
              active_students: activeSt.length,
              total_students: students.length,
              scheduled_appointments: appointments.filter(
                (a) => a.status === "scheduled"
              ).length,
              assessments_count: assessments.length,
              completed_sessions_30d: workoutLogs.length,
            },
          ],
        });
        return;
      }

      const res = await fetch("/api/studio", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setHasStudioAccess(
        Boolean(data.hasStudioAccess) || caps.canShareTeamLibrary
      );
      setIsOwner(data.isOwner !== false);
      if (data.branding) {
        setStudioName(data.branding.studio_name || coachProfile.brand_name || "");
        setStudioLogoUrl(
          data.branding.studio_logo_url || coachProfile.avatar_url || ""
        );
        setStudioColor(data.branding.studio_primary_color || "#10b981");
      }
      if (Array.isArray(data.members)) setMembers(data.members);
      if (Array.isArray(data.sharedWorkouts))
        setSharedWorkouts(data.sharedWorkouts);
      if (Array.isArray(data.sharedDiets)) setSharedDiets(data.sharedDiets);
      if (data.analytics) setAnalytics(data.analytics);
    } finally {
      setLoading(false);
    }
  }, [
    isDemoMode,
    caps.canShareTeamLibrary,
    caps.maxCoaches,
    workouts,
    nutritionPlans,
    students,
    appointments,
    assessments,
    workoutLogs,
    coachProfile.id,
    coachProfile.full_name,
    coachProfile.brand_name,
    coachProfile.avatar_url,
    members.length,
  ]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const handleInviteCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    if (1 + members.length >= 5) {
      showToast(
        "Alcanzaste el límite de 5 coaches en tu plan Estudio / Team.",
        "err"
      );
      return;
    }

    setSaving(true);
    try {
      if (isDemoMode) {
        const newMem: StudioMember = {
          id: `demo-mem-${Date.now()}`,
          owner_coach_id: coachProfile.id,
          invited_name: inviteName.trim(),
          invited_email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
          status: "invited",
          assigned_student_ids: [],
          created_at: new Date().toISOString(),
        };
        setMembers((prev) => [...prev, newMem]);
        setInviteName("");
        setInviteEmail("");
        showToast("Entrenador invitado al Estudio (modo demo).");
        return;
      }

      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invited_name: inviteName.trim(),
          invited_email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "No se pudo agregar al entrenador.", "err");
        return;
      }
      setInviteName("");
      setInviteEmail("");
      showToast("Entrenador vinculado al Estudio correctamente.");
      await loadStudio();
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (isDemoMode) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      showToast("Entrenador removido del Estudio.");
      return;
    }
    const res = await fetch(`/api/studio?memberId=${encodeURIComponent(memberId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Entrenador removido del Estudio.");
      await loadStudio();
    } else {
      showToast("No se pudo remover al entrenador.", "err");
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      updateCoachProfile({
        studio_name: studioName.trim() || undefined,
        brand_name: studioName.trim() || coachProfile.brand_name,
        studio_logo_url: studioLogoUrl.trim() || undefined,
        studio_primary_color: studioColor,
      });

      if (!isDemoMode) {
        const res = await fetch("/api/studio", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "branding",
            studio_name: studioName.trim(),
            studio_logo_url: studioLogoUrl.trim(),
            studio_primary_color: studioColor,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "No se pudo guardar la marca blanca.", "err");
          return;
        }
      }

      showToast(
        "Marca blanca actualizada. Se aplicará en todos tus reportes PDF y perfil público."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!hasStudioAccess && !loading) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-500/25 bg-[#0e0f12] p-7 sm:p-10">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Crown className="h-3.5 w-3.5" />
              Exclusivo Plan Estudio / Team ($1,199 MXN / mes)
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Escala tu Gimnasio o Estudio con Gestión Multi-Coach
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Administra hasta <strong className="text-white">5 entrenadores</strong>{" "}
              bajo un mismo estudio, comparte plantillas de rutinas y dietas en tiempo
              real, aplica <strong className="text-white">marca blanca</strong> en
              reportes PDF y consulta la analítica consolidada de todo tu equipo.
            </p>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                {
                  icon: Users,
                  title: "Hasta 5 Coaches Vinculados",
                  desc: "Invita entrenadores, define roles y coordina carteras con alumnos ilimitados.",
                },
                {
                  icon: Library,
                  title: "Biblioteca Compartida",
                  desc: "Plantillas de rutinas y dietas accesibles para todo el equipo del estudio.",
                },
                {
                  icon: Palette,
                  title: "Marca Blanca Total",
                  desc: "Tu logo, nombre y color oficial en reportes PDF y Directorio Público.",
                },
                {
                  icon: BarChart3,
                  title: "Analítica Consolidada",
                  desc: "Visibilidad ejecutiva de alumnos activos, citas, evaluaciones y cumplimiento.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-white/[0.08] bg-[#060607] p-4"
                  >
                    <Icon className="h-5 w-5 text-emerald-400" />
                    <h3 className="mt-2 text-sm font-bold text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3 pt-3">
              <Link
                href="/coach/plans?tab=saas"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
              >
                <Crown className="h-4 w-4" />
                Actualizar a Estudio / Team ($1,199 MXN/mes)
              </Link>
              <Link
                href="/coach"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:border-white/30 hover:text-white"
              >
                Volver al Panel
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalCoachesCount = 1 + members.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-400">
            <Building2 className="h-3.5 w-3.5" />
            Estudio / Team · Marca Blanca Multi-Coach
          </p>
          <h1 className="text-2xl font-extrabold text-white">
            {studioName || coachProfile.brand_name || "Mi Estudio"}
          </h1>
          <p className="text-xs text-zinc-400">
            {totalCoachesCount} de 5 coaches activos · Alumnos ilimitados · 0%
            publicidad
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "team", label: "Equipo (5)", icon: Users },
              { key: "library", label: "Biblioteca", icon: Library },
              { key: "branding", label: "Marca Blanca", icon: Palette },
              { key: "analytics", label: "Analítica", icon: BarChart3 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === t.key
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-white/10 bg-[#060607] text-zinc-300 hover:border-white/25 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast.msg}
        </div>
      )}

      {/* TAB 1: EQUIPO MULTI-COACH */}
      {activeTab === "team" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  Entrenadores del Estudio ({totalCoachesCount}/5)
                </h2>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  {Math.max(0, 5 - totalCoachesCount)} cupo(s) disponibles
                </span>
              </div>

              <div className="space-y-2.5">
                {/* Titular */}
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        coachProfile.avatar_url ||
                        "https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=128&q=80"
                      }
                      alt={coachProfile.full_name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-xs font-bold text-white">
                        {coachProfile.full_name} (Tú)
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {coachProfile.email}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                    Titular
                  </span>
                </div>

                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {m.invited_name}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {m.invited_email} ·{" "}
                        <span className="capitalize">
                          {m.role === "assistant" ? "Asistente" : "Coach"}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.status === "active"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {m.status === "active" ? "Vinculado" : "Invitado"}
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.id)}
                          aria-label="Remover entrenador"
                          className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {members.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-zinc-500">
                    Aún no has vinculado otros coaches. Invita hasta 4
                    entrenadores adicionales para operar juntos bajo el mismo
                    estudio.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleInviteCoach}
              className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">
                  Vincular Entrenador al Estudio
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Si el entrenador ya tiene cuenta Coach en MiGymBrou, se
                vinculará automáticamente y compartirá la biblioteca de
                plantillas del estudio.
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ej. Andrea Morales"
                  className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="coach@tuestudio.com"
                  className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Rol en el Estudio
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as StudioMemberRole)
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                >
                  <option value="coach">Coach (rutinas, dietas y alumnos)</option>
                  <option value="assistant">
                    Asistente (apoyo y evaluaciones)
                  </option>
                </select>
              </div>

              <button
                type="submit"
                disabled={saving || !isOwner || totalCoachesCount >= 5}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {totalCoachesCount >= 5
                  ? "Límite de 5 coaches alcanzado"
                  : saving
                  ? "Vinculando..."
                  : "Agregar Entrenador al Equipo"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: BIBLIOTECA COMPARTIDA */}
      {activeTab === "library" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Dumbbell className="h-4 w-4 text-emerald-400" />
                Plantillas de Rutinas Compartidas ({sharedWorkouts.length})
              </h2>
              <Link
                href="/coach/workouts"
                className="text-xs font-semibold text-emerald-400 hover:underline"
              >
                Ir a Rutinas →
              </Link>
            </div>
            {sharedWorkouts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">
                Aún no hay plantillas de rutinas guardadas en el estudio.
                Cualquier plantilla creada por ti o tus coaches vinculados
                aparecerá aquí.
              </p>
            ) : (
              <div className="space-y-2">
                {sharedWorkouts.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#060607] p-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{w.title}</p>
                      <p className="text-[11px] text-zinc-400">
                        Autor: {w.author_name} · Nivel:{" "}
                        {w.level || "intermedio"}
                      </p>
                    </div>
                    <Link
                      href="/coach/workouts"
                      className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
                    >
                      Usar
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Utensils className="h-4 w-4 text-emerald-400" />
                Plantillas de Dietas Compartidas ({sharedDiets.length})
              </h2>
              <Link
                href="/coach/plans"
                className="text-xs font-semibold text-emerald-400 hover:underline"
              >
                Ir a Dietas →
              </Link>
            </div>
            {sharedDiets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-zinc-500">
                Aún no hay plantillas de dietas compartidas. Crea una plantilla
                en Planes y Dietas para que todo tu estudio pueda asignarla.
              </p>
            ) : (
              <div className="space-y-2">
                {sharedDiets.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Autor: {d.author_name} · {d.daily_calories || 2000} kcal
                      </p>
                    </div>
                    <Link
                      href="/coach/plans"
                      className="shrink-0 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
                    >
                      Usar
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MARCA BLANCA */}
      {activeTab === "branding" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveBranding}
            className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 lg:col-span-6"
          >
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Palette className="h-4 w-4 text-emerald-400" />
              Identidad de Marca Blanca (PDFs y Perfil Público)
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                Nombre del Estudio / Gimnasio
              </label>
              <input
                type="text"
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                placeholder="Ej. Iron Peak Performance Studio"
                className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                URL del Logo Oficial del Estudio
              </label>
              <input
                type="url"
                value={studioLogoUrl}
                onChange={(e) => setStudioLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">
                Color Principal de Reportes PDF
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={studioColor}
                  onChange={(e) => setStudioColor(e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-[#060607] p-1"
                />
                <input
                  type="text"
                  value={studioColor}
                  onChange={(e) => setStudioColor(e.target.value)}
                  className="w-32 rounded-xl border border-white/15 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !isOwner}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Guardando..." : "Guardar Marca Blanca"}
            </button>
          </form>

          {/* Vista previa del encabezado PDF */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 lg:col-span-6">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Vista previa de encabezado en Reportes PDF
            </p>
            <div className="rounded-xl bg-white p-5 text-slate-900 shadow-lg">
              <div
                className="flex items-center justify-between border-b-2 pb-3"
                style={{ borderColor: studioColor }}
              >
                <div className="flex items-center gap-3">
                  {studioLogoUrl ? (
                    <img
                      src={studioLogoUrl}
                      alt={studioName}
                      className="h-11 w-11 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-sm font-black text-white"
                      style={{ backgroundColor: studioColor }}
                    >
                      {(studioName || "E").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p
                      className="text-[10px] font-bold uppercase tracking-widest"
                      style={{ color: studioColor }}
                    >
                      {studioName || "Tu Estudio"} · Marca Blanca
                    </p>
                    <p className="text-base font-extrabold text-slate-950">
                      Reporte de Rutina de Entrenamiento
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-700">
                  {studioName || "Tu Estudio"}
                </span>
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                Sin marcas de agua de MiGymBrou. Incluye imágenes de cada
                ejercicio, fotos de dietas y gráficas de progreso.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANALÍTICA CONSOLIDADA */}
      {activeTab === "analytics" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Alumnos Activos (Estudio)",
                value: analytics?.active_students ?? 0,
                sub: `${analytics?.total_students ?? 0} totales registrados`,
                icon: Users,
              },
              {
                label: "Citas Programadas",
                value: analytics?.scheduled_appointments ?? 0,
                sub: "Consolidado del equipo",
                icon: CalendarCheck,
              },
              {
                label: "Evaluaciones Registradas",
                value: analytics?.total_assessments ?? 0,
                sub: "Historial antropométrico",
                icon: Activity,
              },
              {
                label: "Sesiones Completadas (30d)",
                value: analytics?.completed_sessions_30d ?? 0,
                sub: "Cumplimiento global de alumnos",
                icon: ShieldCheck,
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {kpi.label}
                    </span>
                    <Icon className="h-4 w-4 text-emerald-400" />
                  </div>
                  <p className="mt-2 text-2xl font-black text-white">
                    {kpi.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">{kpi.sub}</p>
                </div>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0f12]">
            <div className="border-b border-white/[0.06] px-5 py-3.5">
              <h2 className="text-sm font-bold text-white">
                Desempeño por Entrenador del Estudio
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.06] bg-[#060607] text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Coach</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Alumnos Activos</th>
                    <th className="px-4 py-3">Citas</th>
                    <th className="px-4 py-3">Evaluaciones</th>
                    <th className="px-4 py-3">Sesiones (30d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {(analytics?.coaches_breakdown || []).map((row) => (
                    <tr key={row.coach_id}>
                      <td className="px-4 py-3 font-semibold text-white">
                        {row.coach_name}
                      </td>
                      <td className="px-4 py-3 capitalize text-zinc-400">
                        {row.role === "owner" ? "Titular" : row.role}
                      </td>
                      <td className="px-4 py-3 font-mono text-emerald-400">
                        {row.active_students}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300">
                        {row.scheduled_appointments}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300">
                        {row.assessments_count}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300">
                        {row.completed_sessions_30d}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
