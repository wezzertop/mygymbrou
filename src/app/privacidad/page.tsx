import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Clock,
  Database,
  Dumbbell,
  EyeOff,
  Lock,
  Mail,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  LEGAL_SUPPORT_EMAIL,
} from "@/lib/legal";

export const metadata = {
  title: "Aviso de Privacidad Integral (LFPDPPP) | MiGymBrou",
  description:
    "Aviso de Privacidad Integral de MiGymBrou (migymbrou.com) conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) en México.",
};

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#060607] text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060607]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-950">
              <Dumbbell className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="truncate text-[15px] font-semibold tracking-tight text-white">
              MiGym<span className="text-emerald-400">Brou</span>
            </span>
          </Link>

          <nav className="flex shrink-0 items-center gap-2">
            <Link
              href="/terminos"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-400"
            >
              <span className="sm:hidden">Términos</span>
              <span className="hidden sm:inline">Términos y Condiciones</span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>Inicio</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
              LFPDPPP · México · migymbrou.com
            </span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              Versión {CURRENT_PRIVACY_VERSION}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Aviso de Privacidad Integral
          </h1>
          <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Emitido en cumplimiento con la Ley Federal de Protección de Datos
            Personales en Posesión de los Particulares (LFPDPPP) y su Reglamento
            en los Estados Unidos Mexicanos. Vigencia: noviembre 2026 (
            <span className="font-mono text-zinc-300">
              {CURRENT_PRIVACY_VERSION}
            </span>
            ).
          </p>
        </div>

        {/* 1. Responsable */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              1. Identidad del Responsable y Contacto Oficial
            </h2>
          </div>
          <div className="space-y-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              <strong className="text-zinc-200">MiGymBrou</strong> (operador de
              la plataforma SaaS disponible en{" "}
              <strong className="text-zinc-200">migymbrou.com</strong>) es
              responsable del tratamiento, confidencialidad y protección de los
              datos personales que proporcionas como Coach, Estudio/Gimnasio o
              Alumno (vinculado o independiente).
            </p>
            <p>
              Canal oficial para consultas de privacidad, revocación de
              consentimiento y Derechos ARCO:{" "}
              <a
                href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                className="font-semibold text-emerald-400 hover:underline"
              >
                {LEGAL_SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>

        {/* 2. Datos Recabados */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              2. Datos Personales que Recabamos
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Recabamos únicamente los datos necesarios para operar tu cuenta y
              los módulos que elijas utilizar:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-zinc-200">
                  Identificación, cuenta y contacto:
                </strong>{" "}
                nombre completo, nombre de usuario único opcional (
                <span className="font-mono text-zinc-300">@usuario</span>),
                correo electrónico, teléfono/WhatsApp opcional y fotografía de
                perfil.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Perfil profesional del Coach / Estudio:
                </strong>{" "}
                marca comercial o gimnasio, logotipo de marca blanca,
                especialidades, ciudad, años de experiencia, paquetes de
                asesoría, diplomas/certificaciones públicas y{" "}
                <strong className="text-zinc-200">
                  documentos privados de verificación de identidad
                </strong>{" "}
                (identificación oficial frente/reverso y comprobación de rostro).
              </li>
              <li>
                <strong className="text-zinc-200">
                  Expediente deportivo y datos opcionales de salud del Alumno
                  (Datos Sensibles):
                </strong>{" "}
                lesiones previas o actuales, alergias o intolerancias
                alimentarias, medicamentos, condiciones crónicas declaradas
                voluntariamente, suplementación, mediciones antropométricas,
                fotografías de progreso, rutinas y planes nutricionales.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Interacción social y Estados Temporales (24h):
                </strong>{" "}
                relaciones de seguimiento (<em>Seguir / Siguiendo</em>), estados
                de texto o fotografía con vigencia de 24 horas, configuración de
                audiencia elegida por el autor y conteo de visualizaciones.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Suscripción, pagos y evidencia de consentimiento legal:
                </strong>{" "}
                estado de plan SaaS procesado vía <strong>Stripe</strong>{" "}
                (MiGymBrou nunca almacena números completos de tarjeta ni CVV),
                así como registro auditable de aceptación de la versión{" "}
                <span className="font-mono text-zinc-300">
                  {CURRENT_PRIVACY_VERSION}
                </span>{" "}
                (fecha y hora UTC, versión aceptada, dirección IP y agente de
                navegador).
              </li>
            </ul>
          </div>
        </section>

        {/* 3. Finalidades */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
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
                  Autenticar cuentas de Coach, Estudio o Alumno (vinculado o
                  independiente) y operar el aislamiento de expedientes.
                </li>
                <li>
                  Gestionar rutinas, planes nutricionales, agenda de citas,
                  evaluaciones antropométricas, reportes PDF y Estados de 24h
                  bajo la privacidad elegida por cada autor.
                </li>
                <li>
                  Validar la identidad oficial y rostro de Coaches (plazo de 15
                  días) para seguridad del directorio y prevención de fraude.
                </li>
                <li>
                  Procesar suscripciones SaaS, cambios de plan, programa de
                  referidos, soporte técnico y acreditar el consentimiento legal
                  electrónico.
                </li>
              </ul>
            </div>

            <div>
              <p className="font-semibold text-zinc-200">
                B. Finalidades Secundarias (opcionales):
              </p>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
                <li>
                  Avisos de mejoras de producto, nuevas funcionalidades y
                  encuestas de calidad.
                </li>
                <li>
                  Métricas agregadas y anonimizadas para estabilidad y mejora
                  del rendimiento técnico.
                </li>
              </ul>
              <p className="mt-2">
                Puedes oponerte en cualquier momento a las finalidades
                secundarias escribiendo a{" "}
                <a
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                  className="font-semibold text-emerald-400 hover:underline"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>
                .
              </p>
            </div>
          </div>
        </section>

        {/* 4. Aislamiento Multi-Tenant y Seguridad RLS */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <EyeOff className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              4. Aislamiento Multi-Tenant, RLS y Control de Audiencia
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              MiGymBrou opera con estricto{" "}
              <strong className="text-emerald-400">
                aislamiento multi-tenant
              </strong>{" "}
              en <strong className="text-zinc-200">Supabase</strong> mediante
              cifrado en tránsito (HTTPS/TLS), políticas de seguridad a nivel de
              fila (<strong className="text-zinc-200">Row Level Security</strong>
              ) y buckets privados de almacenamiento.
            </p>
            <p>
              Tus datos sensibles de expediente solo son accesibles para ti y tu
              Coach activo vinculado. En los{" "}
              <strong className="text-zinc-200">Estados de 24 horas</strong>, las
              políticas RLS y los enlaces firmados temporales restringen el
              acceso únicamente a la audiencia configurada por el autor:{" "}
              <em>Vínculos activos</em>, <em>Seguidores</em> o{" "}
              <em>Solo yo (Privado)</em>, sin revelar a terceros la existencia de
              estados restringidos.
            </p>
          </div>
        </section>

        {/* 5. Transferencias */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              5. Transferencias Necesarias para la Operación
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              <strong className="text-zinc-200">
                MiGymBrou nunca vende, renta ni comercializa tus datos
                personales.
              </strong>{" "}
              Únicamente comparte los datos estrictamente necesarios con
              encargados tecnológicos: <strong>Stripe</strong> (pagos y Portal de
              Clientes), <strong>Supabase</strong> e infraestructura cloud
              (autenticación, base de datos con RLS y almacenamiento privado), y
              autoridades competentes exclusivamente mediante requerimiento legal
              fundado y motivado.
            </p>
          </div>
        </section>

        {/* 6. Conservación, Bloqueo y Eliminación de Datos */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              6. Conservación, Bloqueo y Eliminación de Datos
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Conservamos tus datos únicamente durante el tiempo necesario para
              cumplir las finalidades descritas y las obligaciones legales
              aplicables en México:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-zinc-200">
                  Estados temporales de 24 horas y sus fotografías:
                </strong>{" "}
                dejan de ser visibles automáticamente al cumplirse 24 horas (o de
                inmediato si el autor los elimina) y se depuran periódicamente de
                la base de datos y del almacenamiento privado.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Expediente deportivo y datos opcionales de salud:
                </strong>{" "}
                se mantienen mientras la cuenta del Alumno permanezca activa. Al
                finalizar la relación con un Coach, el acceso operativo del Coach
                se revoca de inmediato y el Alumno conserva su historial hasta
                que decida actualizarlo o solicitar su cancelación.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Documentos de verificación de identidad (ID oficial y rostro):
                </strong>{" "}
                se resguardan en bucket privado exclusivamente para validar
                identidad, prevenir fraude y atender obligaciones de seguridad;
                nunca se exhiben públicamente y pueden bloquearse o suprimirse
                una vez cumplida su finalidad o al causar baja definitiva, salvo
                obligación legal de conservación.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Registro auditable de aceptación legal (
                  <span className="font-mono">{CURRENT_PRIVACY_VERSION}</span>):
                </strong>{" "}
                se conserva el comprobante electrónico (identificador de usuario,
                versión aceptada, fecha y hora UTC, dirección IP y agente de
                navegador) por el plazo legal aplicable para acreditar tu
                consentimiento.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Bloqueo y supresión tras baja de cuenta:
                </strong>{" "}
                cuando solicitas la cancelación de tus datos, estos pasan a un
                periodo de <strong>bloqueo</strong> que impide su tratamiento
                operativo durante el plazo de prescripción legal correspondiente y
                posteriormente se eliminan de forma irreversible.
              </li>
            </ul>
          </div>
        </section>

        {/* 7. Derechos ARCO y Revocación */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              7. Ejercicio de Derechos ARCO y Revocación del Consentimiento
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Conforme a la LFPDPPP, puedes ejercer en cualquier momento tus
              derechos de <strong className="text-zinc-200">Acceso</strong>,{" "}
              <strong className="text-zinc-200">Rectificación</strong>,{" "}
              <strong className="text-zinc-200">Cancelación</strong> y{" "}
              <strong className="text-zinc-200">Oposición (ARCO)</strong>, así
              como revocar tu consentimiento para el tratamiento de tus datos.
            </p>
            <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#060607] p-4">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="space-y-1">
                <p className="font-semibold text-white">
                  Procedimiento y plazos legales (LFPDPPP)
                </p>
                <p className="text-zinc-400">
                  Envía tu solicitud a{" "}
                  <a
                    href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                    className="font-semibold text-emerald-400 hover:underline"
                  >
                    {LEGAL_SUPPORT_EMAIL}
                  </a>{" "}
                  desde el correo registrado en tu cuenta indicando: (1) tu
                  nombre completo, (2) el derecho ARCO o revocación que deseas
                  ejercer y (3) la descripción clara de los datos involucrados.
                  Emitiremos resolución en un plazo máximo de{" "}
                  <strong className="text-zinc-200">20 días hábiles</strong> y,
                  de resultar procedente, la haremos efectiva dentro de los{" "}
                  <strong className="text-zinc-200">15 días hábiles</strong>{" "}
                  siguientes conforme a la legislación mexicana vigente.
                </p>
              </div>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5 text-xs text-zinc-400">
          <Link
            href="/terminos"
            className="inline-flex h-9 items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            ← Consultar Términos y Condiciones ({CURRENT_TERMS_VERSION})
          </Link>
          <Link
            href="/auth"
            className="inline-flex h-9 items-center rounded-xl border border-white/10 px-3.5 font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
          >
            Ir a Iniciar sesión
          </Link>
        </footer>
      </main>
    </div>
  );
}
