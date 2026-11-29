"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Award,
  Camera,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  LogOut,
  Pencil,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { uploadAvatarFile } from "@/lib/avatar-upload";
import { isValidUsername, normalizeUsername } from "@/lib/username-utils";
import {
  CertifiedCoachBadge,
  VerifiedPersonBadge,
} from "@/components/VerificationBadge";
import { IdentityVerificationCard } from "@/components/IdentityVerificationCard";
import { CoachCertificationsManager } from "@/components/CoachCertificationsManager";
import { ReportIssueButton } from "@/components/ReportIssueButton";
import { GymCatalogSelector } from "@/components/GymCatalogSelector";
import { CoachSpecialtySelector } from "@/components/CoachSpecialtySelector";
import {
  Button,
  ResponsiveModal,
  StepGuideCard,
  UI_INPUT,
} from "@/components/ui";

type CoachProfileTab = "perfil" | "diplomas" | "verificacion" | "cuenta";

export default function CoachProfilePage() {
  const router = useRouter();
  const {
    coachProfile,
    coachCertifications,
    isDemoMode,
    updateCoachProfile,
    getFollowerCount,
    getFollowingCount,
    resetOnboarding,
    resetDemoData,
    signOut,
  } = useApp();

  const [tab, setTab] = useState<CoachProfileTab>("perfil");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "verificacion" || t === "diplomas" || t === "cuenta" || t === "perfil") {
      setTab(t);
    }
  }, []);
  const [fullName, setFullName] = useState(coachProfile.full_name || "");
  const [username, setUsername] = useState(coachProfile.username || "");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [brandName, setBrandName] = useState(coachProfile.brand_name || "");
  const [isCustomGym, setIsCustomGym] = useState(false);
  const [customGymCity, setCustomGymCity] = useState("");
  const [specialty, setSpecialty] = useState(coachProfile.specialty || "");
  const [phone, setPhone] = useState(coachProfile.phone || "");
  const [city, setCity] = useState(coachProfile.city || "");
  const [yearsExperience, setYearsExperience] = useState(
    coachProfile.years_experience !== undefined &&
      coachProfile.years_experience !== null
      ? String(coachProfile.years_experience)
      : ""
  );
  const [bio, setBio] = useState(coachProfile.bio || "");
  const [acceptingStudents, setAcceptingStudents] = useState(
    coachProfile.accepting_students ?? true
  );
  const [saved, setSaved] = useState(false);
  const [editProfileModalOpen, setEditProfileModalOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      const nextUrl = await uploadAvatarFile(file, coachProfile.id, isDemoMode);
      updateCoachProfile({ avatar_url: nextUrl });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "No se pudo actualizar la foto."
      );
    } finally {
      setUploadingAvatar(false);
    }
  };
  const [signingOut, setSigningOut] = useState(false);

  // Sincronizar formulario al hidratar datos reales desde Supabase (evita campos vacíos tras F5)
  useEffect(() => {
    setFullName(coachProfile.full_name || "");
    setUsername(coachProfile.username || "");
    setBrandName(coachProfile.brand_name || "");
    setSpecialty(coachProfile.specialty || "");
    setPhone(coachProfile.phone || "");
    setCity(coachProfile.city || "");
    setYearsExperience(
      coachProfile.years_experience !== undefined &&
        coachProfile.years_experience !== null
        ? String(coachProfile.years_experience)
        : ""
    );
    setBio(coachProfile.bio || "");
    setAcceptingStudents(coachProfile.accepting_students ?? true);
  }, [
    coachProfile.id,
    coachProfile.full_name,
    coachProfile.username,
    coachProfile.brand_name,
    coachProfile.specialty,
    coachProfile.phone,
    coachProfile.city,
    coachProfile.years_experience,
    coachProfile.bio,
    coachProfile.accepting_students,
  ]);

  const myDiplomasCount = coachCertifications.filter(
    (c) => c.coach_id === coachProfile.id || !coachProfile.id
  ).length;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    router.push("/auth");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameError(null);

    const cleanUsername = username.trim() ? normalizeUsername(username) : "";
    const prevUsername = (coachProfile.username || "").toLowerCase();
    if (cleanUsername) {
      if (!isValidUsername(cleanUsername)) {
        setUsernameError(
          "El usuario debe tener entre 3 y 24 caracteres (letras, números o guion bajo)."
        );
        return;
      }
      if (cleanUsername !== prevUsername) {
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
    }

    if (isCustomGym && brandName.trim()) {
      fetch("/api/gyms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: brandName.trim(),
          city: customGymCity.trim() || city.trim() || undefined,
          submitted_by_email: coachProfile.email,
        }),
      }).catch(() => {});
      setIsCustomGym(false);
    }
    updateCoachProfile({
      full_name: fullName,
      username: cleanUsername || undefined,
      brand_name: brandName,
      specialty,
      phone,
      city,
      years_experience:
        yearsExperience === "" ? 0 : Math.max(0, Number(yearsExperience) || 0),
      bio,
      accepting_students: acceptingStudents,
    });
    setUsername(cleanUsername);
    setEditProfileModalOpen(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Compact Coach Identity Header with Avatar Upload */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-4">
          <label
            title="Cambiar foto de perfil"
            className="group relative h-16 w-16 shrink-0 cursor-pointer rounded-full"
          >
            <img
              src={
                coachProfile.avatar_url ||
                "https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=160&q=80"
              }
              alt={coachProfile.full_name}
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
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                {coachProfile.full_name}
              </h1>
              <VerifiedPersonBadge
                verified={coachProfile.is_verified_identity}
                compact
              />
              <CertifiedCoachBadge diplomaCount={myDiplomasCount} compact />
            </div>
            <p className="truncate text-xs text-zinc-400">
              {coachProfile.username ? (
                <span className="mr-2 font-semibold text-emerald-400">
                  @{coachProfile.username}
                </span>
              ) : null}
              {coachProfile.brand_name || coachProfile.email}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
              <span>
                <strong className="text-white">
                  {getFollowerCount(coachProfile.id)}
                </strong>{" "}
                seguidores
              </span>
              <span>
                <strong className="text-white">
                  {getFollowingCount(coachProfile.id)}
                </strong>{" "}
                siguiendo
              </span>
              <span className="text-emerald-400">· Toca tu foto para cambiarla</span>
            </div>
          </div>
        </div>

        <Link
          href="/coaches"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span className="sm:hidden">Directorio</span>
          <span className="hidden sm:inline">Ver en Directorio</span>
        </Link>
      </div>

      {avatarError && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
          {avatarError}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Perfil público actualizado correctamente.
        </div>
      )}

      <StepGuideCard
        storageKey="coach_profile"
        heading="Destaca en 3 pasos"
        steps={[
          {
            title: "Completa tu perfil",
            description: "Especialidad, gimnasio y biografía profesional.",
            icon: <User className="h-4 w-4" />,
          },
          {
            title: "Sube tus diplomas",
            description: "Certificaciones verificables visibles en directorio.",
            icon: <Award className="h-4 w-4" />,
          },
          {
            title: "Verifica tu identidad",
            description: "Obtén la insignia oficial de Coach verificado.",
            icon: <ShieldCheck className="h-4 w-4" />,
          },
        ]}
      />

      {/* Unified 4-Col Segmented Tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-white/[0.08] bg-[#0b0c0e] p-1">
        {(
          [
            { key: "perfil", label: "Perfil", icon: User },
            {
              key: "diplomas",
              label: `Diplomas`,
              icon: Award,
            },
            { key: "verificacion", label: "ID", fullLabel: "Verificación", icon: ShieldCheck },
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
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-xs ${
                active
                  ? "bg-white text-zinc-950 shadow-sm"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate sm:hidden">{item.label}</span>
              <span className="hidden truncate sm:inline">
                {"fullLabel" in item ? item.fullLabel : item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MI PERFIL — Clean Summary Card + Full-Screen Modal */}
      {tab === "perfil" && (
        <div className="space-y-4">
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Perfil Público del Coach
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Así te verán tus alumnos y quienes busquen entrenador en el directorio.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setEditProfileModalOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar Perfil
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.06] bg-[#060607] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-zinc-500">Usuario (@username)</p>
                <p className="mt-0.5 font-semibold text-emerald-400">
                  {username ? `@${username}` : "Sin definir — toca Editar Perfil"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Marca / Gimnasio</p>
                <p className="mt-0.5 font-semibold text-white">
                  {brandName || "Sin especificar"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Ciudad / Modalidad</p>
                <p className="mt-0.5 font-semibold text-white">
                  {city || "Sin especificar"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Teléfono / WhatsApp</p>
                <p className="mt-0.5 font-semibold text-white">
                  {phone || "Sin registrar"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Experiencia</p>
                <p className="mt-0.5 font-semibold text-white">
                  {yearsExperience || "1"} año(s)
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-zinc-500">Especialidades</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {specialty ? (
                    specialty.split(",").map((sp) => (
                      <span
                        key={sp.trim()}
                        className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300"
                      >
                        {sp.trim()}
                      </span>
                    ))
                  ) : (
                    <span className="text-zinc-500">Sin especialidades</span>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <p className="text-zinc-500">Biografía / Metodología</p>
                <p className="mt-0.5 leading-relaxed text-zinc-300">
                  {bio || "Aún no has escrito tu biografía profesional."}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    acceptingStudents
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-zinc-500/15 text-zinc-400"
                  }`}
                >
                  {acceptingStudents
                    ? "Visible en el directorio Buscar Coach"
                    : "Oculto del directorio público"}
                </span>
              </div>
            </div>
          </div>

          {/* Full-Screen Mobile / Modal: Editar Perfil Público */}
          <ResponsiveModal
            open={editProfileModalOpen}
            onClose={() => setEditProfileModalOpen(false)}
            title="Editar Perfil Público"
            subtitle="Actualiza cómo te ven alumnos y clientes potenciales"
            icon={
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <User className="h-4 w-4" />
              </span>
            }
            maxWidthClass="sm:max-w-2xl"
            footer={
              <Button
                type="submit"
                form="coach-public-profile-form"
                variant="primary"
                size="lg"
                fullWidth
              >
                <Save className="h-4 w-4" />
                Guardar cambios
              </Button>
            }
          >
            <form
              id="coach-public-profile-form"
              onSubmit={handleSave}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Usuario único (@username)
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsernameError(null);
                        setUsername(normalizeUsername(e.target.value));
                      }}
                      placeholder="tu_usuario"
                      maxLength={24}
                      className={`${UI_INPUT.base} pl-9`}
                    />
                  </div>
                  {usernameError ? (
                    <p className="mt-1 text-[11px] font-medium text-rose-400">
                      {usernameError}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Permite que tus alumnos te encuentren rápido por @{username || "usuario"}.
                    </p>
                  )}
                </div>
              </div>

              <GymCatalogSelector
                value={brandName}
                required={false}
                label="Marca / Gimnasio"
                onChange={(name, meta) => {
                  setBrandName(name);
                  setIsCustomGym(Boolean(meta?.isCustom));
                  setCustomGymCity(meta?.customCity || "");
                }}
              />

              <CoachSpecialtySelector
                value={specialty}
                onChange={setSpecialty}
                label="Especialidades"
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Ciudad / Modalidad
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ej. CDMX (Online y Presencial)"
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Años de experiencia
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    className={UI_INPUT.base}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Biografía / Metodología
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe tu metodología y cómo ayudas a tus alumnos..."
                  className={UI_INPUT.textarea}
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] p-3.5">
                <div>
                  <p className="text-xs font-medium text-white">
                    Visible en el directorio &ldquo;Buscar Coach&rdquo;
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Permite que alumnos nuevos vean tus diplomas y te contacten.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={acceptingStudents}
                  onChange={(e) => setAcceptingStudents(e.target.checked)}
                  className="h-5 w-5 accent-emerald-500"
                />
              </label>
            </form>
          </ResponsiveModal>
        </div>
      )}

      {/* TAB 2: DIPLOMAS */}
      {tab === "diplomas" && <CoachCertificationsManager />}

      {/* TAB 3: VERIFICACIÓN */}
      {tab === "verificacion" && (
        <IdentityVerificationCard role="coach" profile={coachProfile} />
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
                {new Date(coachProfile.terms_accepted_at).toLocaleDateString(
                  "es-MX"
                )}
              </span>{" "}
              ·{" "}
              <Link href="/legal" className="text-emerald-400 hover:underline">
                Leer Términos y Privacidad
              </Link>
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => resetOnboarding("coach")}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-white transition hover:bg-white/[0.08]"
            >
              <HelpCircle className="h-4 w-4 text-emerald-400" />
              Tutorial Guiado
            </button>
            <ReportIssueButton defaultReportedRole="student" />
            {isDemoMode && (
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setSaved(true);
                  setTimeout(() => setSaved(false), 2500);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-zinc-300 transition hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Restaurar Demo
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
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
