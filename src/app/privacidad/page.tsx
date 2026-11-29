import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Database,
  Dumbbell,
  EyeOff,
  Lock,
  Mail,
  Server,
  ShieldCheck,
} from "lucide-react";

export const metadata = {
  title: "Aviso de Privacidad Integral (LFPDPPP) | MiGymBrou",
  description:
    "Aviso de Privacidad Integral de MiGymBrou (migymbrou.com) conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) en México.",
};

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#060607] text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060607]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-zinc-950">
              <Dumbbell className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-white">
              MiGym<span className="text-emerald-400">Brou</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/terminos"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-xl border border-white/10 px-3 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-400"
            >
              <span className="sm:hidden">Términos</span>
              <span className="hidden sm:inline">Términos y Condiciones</span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 px-3 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Inicio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
            LFPDPPP · México · migymbrou.com
          </p>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
            Aviso de Privacidad Integral
          </h1>
          <p className="text-xs text-zinc-400 sm:text-sm">
            Emitido en cumplimiento con la Ley Federal de Protección de Datos Personales
            en Posesión de los Particulares (LFPDPPP) y su Reglamento en los Estados
            Unidos Mexicanos. Última actualización: 2026.
          </p>
        </div>

        {/* 1. Responsable del tratamiento */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              1. Identidad y Domicilio del Responsable
            </h2>
          </div>
          <div className="space-y-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              <strong className="text-zinc-200">MiGymBrou</strong> (operador de la
              plataforma SaaS disponible en{" "}
              <strong className="text-zinc-200">migymbrou.com</strong>) es responsable
              del tratamiento, resguardo y protección de los datos personales que nos
              proporcionas como Coach, Estudio/Gimnasio o Alumno.
            </p>
            <p>
              Para cualquier consulta relacionada con este Aviso de Privacidad o el
              ejercicio de tus derechos, ponemos a tu disposición el correo oficial:{" "}
              <a
                href="mailto:soporte@migymbrou.com"
                className="font-semibold text-emerald-400 hover:underline"
              >
                soporte@migymbrou.com
              </a>
              .
            </p>
          </div>
        </section>

        {/* 2. Datos recabados */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              2. Datos Personales que Recabamos
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Recabamos únicamente los datos necesarios para operar tu cuenta y los
              módulos que decidas utilizar:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-zinc-200">Identificación y contacto:</strong>{" "}
                nombre completo, correo electrónico, número telefónico / WhatsApp
                opcional, fotografía de perfil y género (para adaptar las guías visuales
                anatómicas de ejercicios).
              </li>
              <li>
                <strong className="text-zinc-200">
                  Perfil profesional del Coach / Estudio:
                </strong>{" "}
                nombre comercial o del estudio, logotipo de marca blanca, especialidad,
                ciudad, años de experiencia, paquetes de asesoría, diplomas o
                certificaciones y{" "}
                <strong className="text-zinc-200">
                  documentos de verificación de identidad
                </strong>{" "}
                (identificación oficial vigente y fotografía de rostro / selfie).
              </li>
              <li>
                <strong className="text-zinc-200">
                  Expediente clínico y deportivo opcional del Alumno (Datos Sensibles):
                </strong>{" "}
                lesiones previas o actuales, alergias o intolerancias alimentarias,
                medicamentos en uso, enfermedades o condiciones crónicas declaradas,
                suplementación, experiencia en gimnasio, medidas antropométricas (peso,
                estatura, porcentaje de grasa, masa muscular, perímetros corporales),
                fotografías de progreso físico, rutinas completadas y planes
                nutricionales.
              </li>
              <li>
                <strong className="text-zinc-200">Datos de suscripción y pago:</strong>{" "}
                estado de suscripción SaaS y referencias de facturación. Los datos
                bancarios y de tarjetas de crédito/débito son procesados directamente por{" "}
                <strong>Stripe</strong>; MiGymBrou nunca almacena números completos de
                tarjeta ni códigos CVV.
              </li>
            </ul>
          </div>
        </section>

        {/* 3. Finalidades primarias y secundarias */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              3. Finalidades del Tratamiento (Primarias y Secundarias)
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <div>
              <p className="font-semibold text-zinc-200">
                A. Finalidades Primarias (indispensables para el servicio):
              </p>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
                <li>
                  Crear, autenticar y administrar tu cuenta de Coach, Estudio o Alumno.
                </li>
                <li>
                  Operar la vinculación Coach–Alumno, asignación de rutinas visuales,
                  planes nutricionales, agenda de citas, evaluaciones antropométricas y
                  generación de reportes PDF.
                </li>
                <li>
                  Verificar la identidad oficial (ID + selfie en 15 días) y credenciales
                  de Coaches para mantener la seguridad del directorio público y prevenir
                  fraude o suplantación.
                </li>
                <li>
                  Gestionar suscripciones SaaS, upgrades, downgrades, programa de
                  referidos y soporte técnico.
                </li>
              </ul>
            </div>

            <div>
              <p className="font-semibold text-zinc-200">
                B. Finalidades Secundarias (opcionales):
              </p>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
                <li>
                  Enviar comunicaciones sobre mejoras de producto, nuevas funciones de la
                  plataforma y encuestas de calidad de servicio.
                </li>
                <li>
                  Generar métricas estadísticas agregadas y anonimizadas para mejorar el
                  rendimiento y estabilidad del sistema.
                </li>
              </ul>
              <p className="mt-2 text-zinc-400">
                Si no deseas que tus datos se utilicen para finalidades secundarias,
                puedes solicitarlo en cualquier momento escribiendo a{" "}
                <a
                  href="mailto:soporte@migymbrou.com"
                  className="font-semibold text-emerald-400 hover:underline"
                >
                  soporte@migymbrou.com
                </a>
                .
              </p>
            </div>
          </div>
        </section>

        {/* 4. Aislamiento Multi-Tenant y Seguridad en Almacenamiento */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <EyeOff className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              4. Aislamiento Multi-Tenant y Seguridad de Almacenamiento
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              La arquitectura de MiGymBrou opera bajo un estricto{" "}
              <strong className="text-emerald-400">
                aislamiento multi-tenant por Coach
              </strong>
              . Todos los datos sensibles del Alumno —incluyendo expediente clínico,
              medidas corporales, notas de evaluación y fotografías de progreso— son
              exclusivamente visibles para el propio Alumno y su Coach vinculado activo
              (o los entrenadores autorizados de su Estudio/Team cuando así corresponda).
            </p>
            <p>
              La información se resguarda en infraestructura segura de{" "}
              <strong className="text-zinc-200">Supabase</strong> con cifrado en tránsito
              (HTTPS/TLS), políticas de seguridad a nivel de fila (
              <strong className="text-zinc-200">Row Level Security — RLS</strong>) y{" "}
              <strong className="text-zinc-200">buckets privados</strong> con acceso
              restringido para documentos de verificación de identidad y fotografías de
              progreso.
            </p>
            <div className="rounded-xl border border-white/[0.08] bg-[#060607] p-4">
              <p className="font-semibold text-white">
                Resguardo de Identificación Oficial y Selfie de Verificación
              </p>
              <p className="mt-1.5 text-zinc-400">
                Los documentos de verificación de identidad enviados por Coaches se
                almacenan en repositorios privados con acceso exclusivo del titular y del
                equipo autorizado de moderación, únicamente para validar autenticidad y
                prevenir fraude. Nunca se muestran en el directorio público.
              </p>
            </div>
          </div>
        </section>

        {/* 5. Transferencias Necesarias */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              5. Transferencias Necesarias para la Operación
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              <strong className="text-zinc-200">
                MiGymBrou nunca vende, renta ni comercializa tus datos personales.
              </strong>{" "}
              Únicamente compartimos los datos estrictamente indispensables con
              proveedores tecnológicos que actúan como encargados para operar la
              plataforma:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-zinc-200">Stripe:</strong> procesamiento seguro de
                pagos, suscripciones recurrentes, cupones de referidos y Portal de
                Clientes.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Supabase e infraestructura cloud:
                </strong>{" "}
                autenticación, base de datos PostgreSQL con RLS, almacenamiento privado de
                archivos y hospedaje de la aplicación web.
              </li>
              <li>
                <strong className="text-zinc-200">Autoridades competentes:</strong>{" "}
                únicamente cuando exista requerimiento legal fundado y motivado conforme a
                la legislación mexicana.
              </li>
            </ul>
          </div>
        </section>

        {/* 6. Derechos ARCO */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              6. Ejercicio de Derechos ARCO y Revocación del Consentimiento
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Conforme a la LFPDPPP, tienes derecho en todo momento a ejercer tus derechos{" "}
              <strong className="text-zinc-200">ARCO</strong>:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-zinc-200">Acceso:</strong> conocer qué datos
                personales tenemos de ti y las condiciones de su tratamiento.
              </li>
              <li>
                <strong className="text-zinc-200">Rectificación:</strong> corregir datos
                inexactos o incompletos desde tu perfil o mediante solicitud directa.
              </li>
              <li>
                <strong className="text-zinc-200">Cancelación:</strong> solicitar la
                eliminación de tus datos personales y cierre definitivo de tu cuenta.
              </li>
              <li>
                <strong className="text-zinc-200">Oposición:</strong> oponerte al
                tratamiento de tus datos para fines específicos o revocar tu
                consentimiento.
              </li>
            </ul>
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#060607] p-4">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="space-y-1">
                <p className="font-semibold text-white">
                  Procedimiento para ejercer Derechos ARCO
                </p>
                <p className="text-zinc-400">
                  Envía un correo a{" "}
                  <a
                    href="mailto:soporte@migymbrou.com"
                    className="font-semibold text-emerald-400 hover:underline"
                  >
                    soporte@migymbrou.com
                  </a>{" "}
                  desde el correo electrónico registrado en tu cuenta indicando: (1) tu
                  nombre completo, (2) el derecho ARCO que deseas ejercer y (3) la
                  descripción clara de los datos involucrados. Responderemos en un plazo
                  máximo de 20 días hábiles conforme a la legislación mexicana vigente.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Estados Temporales (24h), Control de Audiencia y Registro de Consentimiento */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white sm:text-xl">
              7. Estados Temporales (24h), Privacidad Social y Evidencia de Consentimiento
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Los <strong className="text-zinc-200">Estados Temporales de 24 horas</strong>{" "}
              y sus fotografías se resguardan mediante políticas de seguridad a nivel de fila
              (RLS) y almacenamiento privado con enlaces temporales. La visibilidad se limita
              estrictamente a la audiencia elegida por el autor (<em>Vínculos activos</em>,{" "}
              <em>Seguidores</em> o <em>Solo yo</em>), y el autor puede modificar la audiencia
              o eliminar cualquier estado en cualquier momento.
            </p>
            <p>
              Para acreditar la aceptación electrónica de nuestros Términos y de este Aviso de
              Privacidad (versión vigente{" "}
              <strong className="text-zinc-200">2026-11-v2</strong>), conservamos un registro
              auditable que incluye identificador de usuario, versión aceptada, fecha y hora
              UTC, así como metadatos técnicos de la solicitud (dirección IP y agente de
              navegador). Cualquier duda o solicitud ARCO se atiende en{" "}
              <a
                href="mailto:soporte@migymbrou.com"
                className="font-semibold text-emerald-400 hover:underline"
              >
                soporte@migymbrou.com
              </a>
              .
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-zinc-500">
          <Link href="/terminos" className="text-emerald-400 hover:underline">
            ← Consultar Términos y Condiciones
          </Link>
          <Link href="/auth" className="hover:text-zinc-300">
            Ir a Iniciar sesión
          </Link>
        </div>
      </main>
    </div>
  );
}
