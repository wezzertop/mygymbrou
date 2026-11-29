"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Camera,
  CheckCircle2,
  HelpCircle,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Target,
  User,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { uploadAvatarFile } from "@/lib/avatar-upload";
import { Gender } from "@/types/database";
import { isValidUsername, normalizeUsername } from "@/lib/username-utils";
import { IdentityVerificationCard } from "@/components/IdentityVerificationCard";
import { VerifiedPersonBadge } from "@/components/VerificationBadge";
import { ReportIssueButton } from "@/components/ReportIssueButton";

const PRIMARY_GOALS = [
  "Pérdida de grasa",
  "Hipertrofia (ganar masa muscular)",
  "Recomposición corporal",
  "Fuerza",
  "Resistencia / Rendimiento",
];

const PRIORITY_ZONES = [
  "Abdomen",
  "Brazos/Bíceps",
  "Espalda",
  "Pierna/Glúteo",
  "Pecho",
  "Hombro",
];

type ProfileTab = "datos" | "metas" | "verificacion" | "cuenta";

export default function StudentProfilePage() {
  const router = useRouter();
  const {
    studentProfile,
    coachProfile,
    students,
    studentRecords,
    studentGoals,
    updateStudentProfile,
    updateStudentGoal,
    getFollowerCount,
    getFollowingCount,
    resetOnboarding,
    signOut,
    isDemoMode,
  } = useApp();

  const activeRelation =
    students.find(
      (s) =>
        s.student_id === studentProfile.id &&
        s.invite_status === "active" &&
        (!coachProfile.id || s.coach_id === coachProfile.id)
    ) || students.find((s) => s.student_id === studentProfile.id);

  const activeRecord = studentRecords.find(
    (r) =>
      (activeRelation && r.coach_student_id === activeRelation.id) ||
      (r.student_id === studentProfile.id &&
        (!coachProfile.id || r.coach_id === coachProfile.id))
  );

  const assignedMultiGoals: string[] =
    activeRecord?.goals && activeRecord.goals.length > 0
      ? activeRecord.goals
      : activeRelation?.initial_goals && activeRelation.initial_goals.length > 0
      ? activeRelation.initial_goals
      : [];

  const [tab, setTab] = useState<ProfileTab>("datos");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    router.push("/auth?role=student");
  };

  const existingGoal = studentGoals.find(
    (g) => g.student_id === studentProfile.id
  );

  // Profile fields
  const [fullName, setFullName] = useState(studentProfile.full_name);
  const [username, setUsername] = useState(studentProfile.username || "");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [gender, setGender] = useState<Gender>(
    studentProfile.gender || "female"
  );
  const [phone, setPhone] = useState(studentProfile.phone || "");
  const [avatarUrl, setAvatarUrl] = useState(studentProfile.avatar_url || "");

  // Goals fields
  const [primaryGoal, setPrimaryGoal] = useState(
    existingGoal?.primary_goal || "Recomposición corporal"
  );
  const [priorityZones, setPriorityZones] = useState<string[]>(
    existingGoal?.priority_zones || ["Abdomen", "Pierna/Glúteo"]
  );
  const [targetWeight, setTargetWeight] = useState(
    existingGoal?.target_weight_kg?.toString() || ""
  );
  const [daysPerWeek, setDaysPerWeek] = useState(
    existingGoal?.days_per_week || 4
  );
  const [limitations, setLimitations] = useState(
    existingGoal?.limitations_or_injuries || ""
  );

  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const nextUrl = await uploadAvatarFile(file, studentProfile.id, isDemoMode);
      setAvatarUrl(nextUrl);
      updateStudentProfile({ avatar_url: nextUrl });
      setSavedMsg("Foto de perfil actualizada correctamente.");
      setTimeout(() => setSavedMsg(null), 2800);
    } catch {
      setSavedMsg("No se pudo actualizar la foto. Intenta con otra imagen.");
      setTimeout(() => setSavedMsg(null), 3000);
    } finally {
      setUploadingAvatar(false);
    }
  };

  React.useEffect(() => {
    if (studentProfile.full_name) setFullName(studentProfile.full_name);
    if (studentProfile.username) setUsername(studentProfile.username);
    if (studentProfile.gender) setGender(studentProfile.gender);
    if (studentProfile.phone) setPhone(studentProfile.phone);
    if (studentProfile.avatar_url) setAvatarUrl(studentProfile.avatar_url);
  }, [
    studentProfile.full_name,
    studentProfile.username,
    studentProfile.gender,
    studentProfile.phone,
    studentProfile.avatar_url,
  ]);

  React.useEffect(() => {
    if (!existingGoal) return;
    if (existingGoal.primary_goal) setPrimaryGoal(existingGoal.primary_goal);
    if (existingGoal.priority_zones?.length)
      setPriorityZones(existingGoal.priority_zones);
    if (existingGoal.target_weight_kg != null)
      setTargetWeight(String(existingGoal.target_weight_kg));
    if (existingGoal.days_per_week) setDaysPerWeek(existingGoal.days_per_week);
    if (existingGoal.limitations_or_injuries)
      setLimitations(existingGoal.limitations_or_injuries);
  }, [existingGoal]);

  const toggleZone = (zone: string) => {
    setPriorityZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentGoal({
      student_id: studentProfile.id,
      primary_goal: primaryGoal,
      priority_zones: priorityZones,
      target_weight_kg: targetWeight ? Number(targetWeight) : undefined,
      days_per_week: daysPerWeek,
      limitations_or_injuries: limitations,
    });
    setSavedMsg("Metas actualizadas y sincronizadas con tu Coach.");
    setTimeout(() => setSavedMsg(null), 3200);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameError(null);

    const cleanUsername = username.trim() ? normalizeUsername(username) : "";
    if (cleanUsername) {
      if (!isValidUsername(cleanUsername)) {
        setUsernameError(
          "El usuario debe tener entre 3 y 24 caracteres (letras, números o guion bajo)."
        );
        return;
      }
      try {
        const res = await fetch(
          `/api/students/search?checkUsername=${encodeURIComponent(
            cleanUsername
          )}`
        );
        const data = await res.json();
        if (!data.available) {
          setUsernameError(data.reason || "Este @usuario ya está en uso.");
          return;
        }
      } catch {
        // continuar si no hay red
      }
    }

    updateStudentProfile({
      full_name: fullName,
      username: cleanUsername || undefined,
      gender,
      phone,
      avatar_url: avatarUrl,
    });
    setSavedMsg("Datos personales guardados correctamente.");
    setTimeout(() => setSavedMsg(null), 2800);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Compact Profile Identity Header with Avatar Upload */}
      <div className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5">
        <label
          title="Cambiar foto de perfil"
          className="group relative h-16 w-16 shrink-0 cursor-pointer rounded-full"
        >
          <img
            src={
              studentProfile.avatar_url ||
              "https://images.unsplash.com/photo-1548690312-e3b507d8c110?auto=format&fit=crop&w=160&q=80"
            }
            alt={studentProfile.full_name}
            className="h-16 w-16 rounded-full object-cover ring-2 ring-white/15 transition group-hover:ring-emerald-400/70"
          />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0e0f12] bg-emerald-500 text-zinc-950 shadow-md transition group-hover:bg-emerald-400">
            {uploadingAvatar ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarUpload}
            disabled={uploadingAvatar}
            className="hidden"
          />
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-lg font-semibold tracking-tight text-white sm:text-xl">
              {studentProfile.full_name}
            </h1>
            <VerifiedPersonBadge
              verified={studentProfile.is_verified_identity}
              compact
            />
          </div>
          <p className="truncate text-xs text-zinc-400">
            {studentProfile.username ? (
              <span className="mr-2 font-semibold text-emerald-400">
                @{studentProfile.username}
              </span>
            ) : null}
            {studentProfile.email || "Perfil de Alumno"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
            <span>
              <strong className="text-white">
                {getFollowingCount(studentProfile.id)}
              </strong>{" "}
              siguiendo
            </span>
            <span>
              <strong className="text-white">
                {getFollowerCount(studentProfile.id)}
              </strong>{" "}
              seguidores
            </span>
            <span className="font-medium text-emerald-400">· {primaryGoal}</span>
          </div>
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      {/* Clean Pill Tabs — Zero Friction, One Section at a Time */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { key: "datos", label: "Datos", icon: User },
            { key: "metas", label: "Mis Metas", icon: Target },
            { key: "verificacion", label: "Verificación", icon: ShieldCheck },
            { key: "cuenta", label: "Cuenta", icon: HelpCircle },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-medium transition ${
                active
                  ? "bg-white text-zinc-950"
                  : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-white/25 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DATOS PERSONALES */}
      {tab === "datos" && (
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6"
        >
          <div>
            <h2 className="text-base font-semibold text-white">
              Datos Personales
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Información básica y preferencia de guía visual en tus rutinas.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Nombre completo
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Nombre de usuario (@usuario)
              </label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setUsernameError(null);
                  }}
                  placeholder="tu_usuario"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] pl-9 pr-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
                />
              </div>
              {usernameError ? (
                <p className="mt-1 text-[11px] text-rose-400">{usernameError}</p>
              ) : (
                <p className="mt-1 text-[10px] text-zinc-500">
                  Los coaches pueden buscarte y enviarte invitación por tu @usuario o correo.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Teléfono / WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 55 1234 5678"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Género (Guía Anatómica)
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
              >
                <option value="female">Mujer</option>
                <option value="male">Hombre</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              URL de Foto de Perfil
            </label>
            <div className="relative">
              <Camera className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] pl-9 pr-3.5 text-xs text-white outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              <Save className="h-4 w-4" />
              Guardar cambios
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: MIS METAS */}
      {tab === "metas" && (
        <form
          onSubmit={handleSaveGoals}
          className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6"
        >
          <div>
            <h2 className="text-base font-semibold text-white">
              Objetivos y Disponibilidad
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Se sincronizan automáticamente con el expediente de tu Coach.
            </p>
          </div>

          {assignedMultiGoals.length > 0 && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Objetivos definidos en tu expediente con {coachProfile.full_name || "tu Coach"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {assignedMultiGoals.map((goal) => (
                  <span
                    key={goal}
                    className="rounded-lg border border-emerald-500/30 bg-[#060607] px-2.5 py-1 text-xs font-semibold text-emerald-200"
                  >
                    {goal}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Objetivo principal
            </label>
            <select
              value={primaryGoal}
              onChange={(e) => setPrimaryGoal(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
            >
              {PRIMARY_GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-zinc-400">
              Zonas prioritarias
            </label>
            <div className="flex flex-wrap gap-2">
              {PRIORITY_ZONES.map((zone) => {
                const active = priorityZones.includes(zone);
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => toggleZone(zone)}
                    className={`h-9 rounded-full px-3.5 text-xs font-medium transition ${
                      active
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-white/10 bg-[#060607] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {zone}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Peso objetivo (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                placeholder="Ej. 60.0"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Días / semana
              </label>
              <select
                value={daysPerWeek}
                onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-sm text-white outline-none focus:border-emerald-500/60"
              >
                {[2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {d} días por semana
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Lesiones o limitaciones (opcional)
            </label>
            <textarea
              rows={2}
              value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="Ej. Molestia en rodilla izquierda con saltos..."
              className="w-full rounded-xl border border-white/10 bg-[#060607] p-3 text-sm text-white outline-none focus:border-emerald-500/60"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            <Save className="h-4 w-4" />
            Guardar y sincronizar metas
          </button>
        </form>
      )}

      {/* TAB 3: VERIFICACIÓN */}
      {tab === "verificacion" && (
        <IdentityVerificationCard role="student" profile={studentProfile} />
      )}

      {/* TAB 4: CUENTA Y AYUDA */}
      {tab === "cuenta" && (
        <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-white">
              Cuenta y Ayuda
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Términos aceptados el{" "}
              <span className="font-mono text-zinc-300">
                {studentProfile.terms_accepted_at &&
                !Number.isNaN(new Date(studentProfile.terms_accepted_at).getTime())
                  ? new Date(studentProfile.terms_accepted_at).toLocaleDateString(
                      "es-MX"
                    )
                  : "Vigente"}
              </span>{" "}
              ·{" "}
              <Link href="/legal" className="text-emerald-400 hover:underline">
                Leer Términos y Privacidad
              </Link>
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={() => resetOnboarding("student")}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 text-xs font-medium text-white transition hover:bg-white/[0.08]"
            >
              <HelpCircle className="h-4 w-4 text-emerald-400" />
              Ver Tutorial Guiado
            </button>
            <ReportIssueButton defaultReportedRole="coach" />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? "Cerrando sesión..." : "Cerrar Sesión"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
