"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  AtSign,
  CheckCircle2,
  Dumbbell,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Sparkles,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import {
  createClient,
  getAppUrl,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { useApp } from "@/context/AppContext";
import { isValidUsername, normalizeUsername } from "@/lib/username-utils";
import { Gender } from "@/types/database";

const GOALS = [
  "Recomposición corporal",
  "Hipertrofia (ganar masa muscular)",
  "Pérdida de grasa",
  "Fuerza",
  "Resistencia / Rendimiento",
];

function RegisterStudentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "with_coach" ? "with_coach" : "independent";

  const { updateStudentProfile, isDemoMode } = useApp();

  const [studentMode, setStudentMode] = useState<"independent" | "with_coach">(
    initialMode
  );
  const [fullName, setFullName] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid"
  >("idle");
  const [usernameFeedback, setUsernameFeedback] = useState<string | null>(null);
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [gender, setGender] = useState<Gender>("female");
  const [fitnessGoal, setFitnessGoal] = useState("Recomposición corporal");
  const [inviteCode, setInviteCode] = useState(
    searchParams.get("token") || searchParams.get("code") || ""
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const normalizedUsername = normalizeUsername(usernameInput);

  // Verificar disponibilidad de @username con debounce
  useEffect(() => {
    if (!usernameInput.trim()) {
      setUsernameStatus("idle");
      setUsernameFeedback(null);
      return;
    }

    if (!isValidUsername(normalizedUsername)) {
      setUsernameStatus("invalid");
      setUsernameFeedback(
        "Usa entre 3 y 24 caracteres: letras, números o guion bajo."
      );
      return;
    }

    let active = true;
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/students/search?checkUsername=${encodeURIComponent(
            normalizedUsername
          )}`
        );
        const data = await res.json();
        if (!active) return;
        if (data.available) {
          setUsernameStatus("available");
          setUsernameFeedback(`@${normalizedUsername} está disponible`);
        } else {
          setUsernameStatus("taken");
          setUsernameFeedback(data.reason || "Este @usuario ya está en uso.");
        }
      } catch {
        if (active) {
          setUsernameStatus("idle");
          setUsernameFeedback(null);
        }
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [usernameInput, normalizedUsername]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError(
        "Debes aceptar los Términos y Condiciones y la Política de Privacidad."
      );
      return;
    }

    if (!isValidUsername(normalizedUsername)) {
      setError(
        "Elige un nombre de usuario válido (3 a 24 caracteres: letras, números o guion bajo)."
      );
      return;
    }

    if (usernameStatus === "taken") {
      setError("Ese nombre de usuario ya está ocupado. Prueba otro.");
      return;
    }

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setLoading(true);
    const termsTimestamp = new Date().toISOString();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    const cleanInviteCode = inviteCode.trim();

    const nextAfterConfirm =
      studentMode === "with_coach"
        ? cleanInviteCode
          ? `/auth/activate?token=${encodeURIComponent(
              cleanInviteCode
            )}&email=${encodeURIComponent(cleanEmail)}&name=${encodeURIComponent(
              cleanName
            )}`
          : "/student/coaches"
        : "/student/workouts";

    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { data: signUpData, error: signUpError } =
          await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo: `${getAppUrl()}/auth/callback?next=${encodeURIComponent(
                nextAfterConfirm
              )}`,
              data: {
                role: "student",
                full_name: cleanName,
                username: normalizedUsername,
                student_mode: studentMode,
                gender,
                fitness_goal: fitnessGoal,
                terms_accepted_at: termsTimestamp,
                terms_version: "2026-11-v2",
                privacy_version: "2026-11-v2",
              },
            },
          });

        if (signUpError) {
          setError(signUpError.message);
          setLoading(false);
          return;
        }

        // Si Supabase inició sesión inmediata (confirmación desactivada), guardar username en profiles y redirigir
        if (signUpData.session && signUpData.user) {
          await supabase
            .from("profiles")
            .update({
              full_name: cleanName,
              username: normalizedUsername,
              student_mode: studentMode,
              gender,
              fitness_goal: fitnessGoal,
            })
            .eq("id", signUpData.user.id);

          await fetch("/api/legal/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acceptance_context: "register_student" }),
          }).catch(() => {});

          router.push(nextAfterConfirm);
          return;
        }

        setSubmitted(true);
      } else {
        // Modo Demo local
        updateStudentProfile({
          full_name: cleanName,
          username: normalizedUsername,
          student_mode: studentMode,
          email: cleanEmail,
          gender,
          fitness_goal: fitnessGoal,
          terms_accepted_at: termsTimestamp,
        });
        router.push(nextAfterConfirm);
      }
    } catch {
      setError("No se pudo completar el registro. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060607] px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/auth?role=student"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a iniciar sesión
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-zinc-950">
              <Dumbbell className="h-3.5 w-3.5 stroke-[2.25]" />
            </span>
            MiGym<span className="text-emerald-400">Brou</span>
          </Link>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 shadow-2xl sm:p-8">
          {submitted ? (
            <div className="space-y-5 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="text-2xl font-extrabold text-white">
                ¡Cuenta de Alumno creada!
              </h1>
              <p className="text-sm leading-relaxed text-zinc-300">
                Enviamos un enlace de confirmación a{" "}
                <span className="font-semibold text-emerald-400">{email}</span>.
                Tu usuario único será{" "}
                <span className="font-bold text-white">
                  @{normalizedUsername}
                </span>
                .
              </p>
              <div className="rounded-xl border border-white/[0.08] bg-[#060607] p-3.5 text-xs text-zinc-300">
                {studentMode === "independent"
                  ? "Al confirmar entrarás directo a armar tus rutinas visuales, medidas y progreso a tu ritmo."
                  : "Al confirmar podrás vincularte con tu Coach o aceptar cualquier invitación in-app que te envíen con tu @usuario o correo."}
              </div>
              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
                {isDemoMode && (
                  <Link
                    href="/student"
                    className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    Ir a mi App (Demo)
                  </Link>
                )}
                <Link
                  href="/auth?role=student"
                  className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200"
                >
                  Ir a Iniciar Sesión
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  Registro Libre de Alumnos
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-white">
                  Crea tu cuenta gratis en MiGymBrou
                </h1>
                <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
                  Entrena por tu cuenta con rutinas visuales o vincúlate con un
                  Coach cuando tú decidas.
                </p>
              </div>

              {/* Selector de Modo: Independiente vs Con Coach */}
              <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStudentMode("independent")}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
                    studentMode === "independent"
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-white/10 bg-[#060607] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <UserCheck
                      className={`h-4 w-4 ${
                        studentMode === "independent"
                          ? "text-emerald-400"
                          : "text-zinc-400"
                      }`}
                    />
                    Alumno Independiente
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    Arma tus propias rutinas visuales, lleva tus medidas y sigue
                    tu progreso gratis.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentMode("with_coach")}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
                    studentMode === "with_coach"
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-white/10 bg-[#060607] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Users
                      className={`h-4 w-4 ${
                        studentMode === "with_coach"
                          ? "text-emerald-400"
                          : "text-zinc-400"
                      }`}
                    />
                    Vincularme con Coach
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    Usa un código de invitación o recibe solicitudes con tu
                    @usuario o correo.
                  </p>
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Nombre completo *
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Andrea Morales"
                      className="w-full rounded-xl border border-white/15 bg-[#060607] py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Campo @username único */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Nombre de usuario único (@usuario) *
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                    <input
                      type="text"
                      required
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="andrea_fit"
                      className="w-full rounded-xl border border-white/15 bg-[#060607] py-3 pl-10 pr-10 text-sm text-white outline-none transition focus:border-emerald-500"
                    />
                    {usernameStatus === "checking" && (
                      <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-zinc-400" />
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-500">
                      Tu coach podrá encontrarte escribiendo{" "}
                      <strong className="text-zinc-300">
                        @{normalizedUsername || "tu_usuario"}
                      </strong>
                    </span>
                    {usernameFeedback && (
                      <span
                        className={
                          usernameStatus === "available"
                            ? "font-semibold text-emerald-400"
                            : "font-semibold text-rose-400"
                        }
                      >
                        {usernameFeedback}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Correo electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      className="w-full rounded-xl border border-white/15 bg-[#060607] py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Contraseña (mín. 8 caracteres) *
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/15 bg-[#060607] py-3 pl-10 pr-11 text-sm text-white outline-none transition focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Guía visual de ejercicios
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-3 text-sm text-white outline-none focus:border-emerald-500"
                    >
                      <option value="female">Mujer</option>
                      <option value="male">Hombre</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Objetivo principal
                    </label>
                    <select
                      value={fitnessGoal}
                      onChange={(e) => setFitnessGoal(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-3 text-sm text-white outline-none focus:border-emerald-500"
                    >
                      {GOALS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {studentMode === "with_coach" && (
                  <div className="rounded-xl border border-white/10 bg-[#060607] p-3.5">
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Código o token de invitación de tu Coach (opcional)
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Si no tienes uno, podrás elegir Coach al entrar"
                      className="w-full rounded-lg border border-white/10 bg-[#0e0f12] px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#060607] accent-emerald-500"
                  />
                  <span>
                    Acepto los{" "}
                    <Link
                      href="/terminos"
                      className="font-semibold text-emerald-400 hover:underline"
                    >
                      Términos y Condiciones
                    </Link>{" "}
                    y el{" "}
                    <Link
                      href="/privacidad"
                      className="font-semibold text-emerald-400 hover:underline"
                    >
                      Aviso de Privacidad
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading || usernameStatus === "taken"}
                  className="h-12 w-full rounded-full bg-emerald-500 text-sm font-extrabold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {loading
                    ? "Creando tu cuenta..."
                    : studentMode === "independent"
                    ? "Crear Cuenta Independiente Gratis"
                    : "Crear Cuenta y Vincularme con Coach"}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-zinc-400">
                ¿Ya tienes cuenta?{" "}
                <Link
                  href="/auth?role=student"
                  className="font-bold text-emerald-400 hover:underline"
                >
                  Iniciar sesión
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RegisterStudentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#060607] text-sm text-zinc-400">
          Cargando registro...
        </div>
      }
    >
      <RegisterStudentContent />
    </Suspense>
  );
}
