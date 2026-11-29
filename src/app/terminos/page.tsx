import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Dumbbell,
  FileText,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  LEGAL_SUPPORT_EMAIL,
} from "@/lib/legal";

export const metadata = {
  title: "Términos y Condiciones | MiGymBrou",
  description:
    "Términos y Condiciones de uso de la plataforma SaaS MiGymBrou (migymbrou.com) para Coaches, Estudios y Alumnos en México.",
};

export default function TerminosPage() {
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
              href="/privacidad"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-400"
            >
              <span className="sm:hidden">Privacidad</span>
              <span className="hidden sm:inline">Aviso de Privacidad</span>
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
              Marco Legal · México (PROFECO)
            </span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              Versión {CURRENT_TERMS_VERSION}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Términos y Condiciones de Uso
          </h1>
          <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Vigencia: noviembre 2026 ({CURRENT_TERMS_VERSION}) · Aplicable a
            Coaches, Estudios/Gimnasios y Alumnos (vinculados o independientes)
            que utilizan <strong className="text-zinc-200">migymbrou.com</strong>{" "}
            en los Estados Unidos Mexicanos.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-xs leading-relaxed text-zinc-300 sm:text-sm">
          Al crear una cuenta, aceptar una invitación o utilizar cualquier módulo
          de <strong className="text-white">MiGymBrou</strong>, otorgas tu
          consentimiento electrónico trazable a los presentes Términos y
          Condiciones (<span className="font-mono">{CURRENT_TERMS_VERSION}</span>
          ) y a nuestro{" "}
          <Link
            href="/privacidad"
            className="font-semibold text-emerald-400 underline hover:text-emerald-300"
          >
            Aviso de Privacidad Integral ({CURRENT_PRIVACY_VERSION})
          </Link>
          .
        </div>

        {/* 1. Naturaleza SaaS y Modalidades de Acceso */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              1. Naturaleza SaaS, Modalidades de Acceso y Planes Vigentes
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              <strong className="text-zinc-200">MiGymBrou</strong> es una
              plataforma tecnológica de software como servicio (SaaS) para la
              gestión de entrenamientos, planes alimenticios, agenda de citas,
              evaluaciones antropométricas, seguimiento de progreso y Estados
              temporales de 24 horas.
            </p>
            <p>
              La suscripción comercial SaaS aplica exclusivamente para{" "}
              <strong className="text-zinc-200">Coaches y Estudios</strong>. El{" "}
              <strong className="text-zinc-200">Alumno</strong> accede de forma
              gratuita bajo dos modalidades operativas:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-zinc-200">
                  Alumno vinculado a un Coach:
                </strong>{" "}
                mediante invitación directa (por correo electrónico o búsqueda
                por <span className="font-mono text-zinc-300">@usuario</span>) o
                al enviar y confirmar una solicitud desde el Directorio Público.
                El expediente clínico-deportivo, rutinas, dietas y evaluaciones
                permanecen estrictamente aislados por cada relación activa{" "}
                <span className="font-mono text-zinc-300">coach–alumno</span>.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Alumno en modo independiente:
                </strong>{" "}
                registro autónomo que permite crear rutinas personales, registrar
                peso/progreso y explorar el directorio de entrenadores sin
                requerir un Coach asignado.
              </li>
            </ul>
            <p>
              El seguimiento social (<em>Seguir / Siguiendo</em>) entre perfiles
              tiene fines informativos y de visualización de Estados autorizados,
              y <strong className="text-zinc-200">nunca sustituye ni otorga acceso</strong>{" "}
              al expediente clínico, mediciones, rutinas ni dietas de una
              asesoría formal activa.
            </p>
            <p>
              Todos los planes para Coaches se expresan en{" "}
              <strong className="text-zinc-200">
                Pesos Mexicanos (MXN) con IVA y Stripe incluidos
              </strong>{" "}
              e incluyen{" "}
              <strong className="text-emerald-400">
                alumnos ilimitados en todos los niveles
              </strong>
              : <em>Inicio / Free</em> ($0 MXN/mes, con catálogo completo, 2
              plantillas de dieta, 1 evaluación mensual por alumno, 1 paquete de
              asesoría, PDF estándar y bloque discreto de publicidad);{" "}
              <em>Coach Pro</em> ($599 MXN/mes, 0% publicidad, plantillas y
              evaluaciones ilimitadas, PDF con marca propia y destacado en
              directorio); y <em>Estudio / Team</em> ($1,199 MXN/mes, hasta 5
              coaches, biblioteca compartida, marca blanca y analítica de
              equipo).
            </p>
          </div>
        </section>

        {/* 2. Precios, Stripe, Upgrades, Downgrades y Cancelación */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              2. Precios, Suscripciones con Stripe, Cambios de Plan y Cancelación
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              MiGymBrou podrá actualizar precios, capacidades o módulos conforme
              a la evolución operativa de la plataforma, respetando siempre el
              corte mensual ya pagado.
            </p>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-zinc-200">
              <strong className="text-emerald-400">
                Garantía de respeto al corte vigente:
              </strong>{" "}
              cualquier ajuste de tarifa o condiciones de un plan contratado
              aplicará únicamente a partir de la siguiente renovación; durante tu
              periodo mensual en curso se respetan íntegramente tu tarifa y
              beneficios vigentes.
            </div>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-zinc-200">
                  Cobro recurrente vía Stripe:
                </strong>{" "}
                <em>Coach Pro</em> ($599 MXN/mes) y <em>Estudio / Team</em>{" "}
                ($1,199 MXN/mes) se renuevan mensualmente de forma automática a
                través de <strong>Stripe</strong> con IVA y procesamiento
                incluidos.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Upgrades con crédito proporcional:
                </strong>{" "}
                al subir de plan antes de finalizar tu mes, el saldo no
                disfrutado (tarifa mensual ÷ 30 días × días restantes) se
                descuenta directamente del nuevo plan y el cambio se activa al
                completarse el pago neto.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Downgrades sin devolución en efectivo:
                </strong>{" "}
                bajar de plan o migrar a <em>Inicio / Free</em> no genera
                reembolsos en efectivo; conservas tus beneficios actuales hasta
                la fecha exacta de corte y el cambio entra en vigor al renovar.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Cancelación desde el Portal de Clientes:
                </strong>{" "}
                puedes cancelar la renovación automática o actualizar tu tarjeta
                en cualquier momento desde el{" "}
                <strong>Portal de Clientes de Stripe</strong> en la sección{" "}
                <em>Planes</em>, conservando acceso hasta el último día del
                periodo pagado.
              </li>
            </ul>
          </div>
        </section>

        {/* 3. Independencia del Convenio y Titularidad de Datos */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              3. Independencia del Convenio, Vínculos Activos y Efectos al Finalizar
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              El directorio <em>&ldquo;Buscar Coach&rdquo;</em> funciona
              únicamente como vitrina informativa y canal inicial de contacto.
              Todo acuerdo económico, cobro de asesoría externa, calendario o
              compromiso entre Coach y Alumno se pacta{" "}
              <strong className="text-zinc-200">
                directamente entre ambas partes
              </strong>
              ; MiGymBrou no es parte de dicho contrato ni responde por acuerdos
              o pagos fuera de la plataforma.
            </p>
            <p>
              El <strong className="text-zinc-200">Alumno</strong> es titular de
              su cuenta personal. Cuando un Coach finaliza una asesoría o el
              Alumno se desvincula: (a) el Coach pierde acceso operativo para
              modificar el expediente y deja de ver estados restringidos a
              vínculos activos; (b) la relación pasa al historial de finalizados;
              y (c) el Alumno conserva su historial personal de evolución y puede
              continuar en modo independiente o vincularse con otro Coach.
            </p>
            <p>
              En caso de cancelación definitiva de cuenta por parte del usuario,
              el acceso se revoca de inmediato y el bloqueo/eliminación de datos
              se ejecuta conforme a lo establecido en nuestro{" "}
              <Link
                href="/privacidad"
                className="font-medium text-emerald-400 hover:underline"
              >
                Aviso de Privacidad
              </Link>
              .
            </p>
          </div>
        </section>

        {/* 4. Respaldo Metodológico y Deslinde Médico */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              4. Respaldo Metodológico y Deslinde de Responsabilidad Física y Médica
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Las referencias técnicas, fórmulas de estimación o literatura
              científica citadas dentro de MiGymBrou —tales como lineamientos de{" "}
              <strong className="text-zinc-200">
                ACSM, ISSN, NSCA, ISAK
              </strong>{" "}
              o publicaciones revisadas por pares— constituyen únicamente{" "}
              <strong className="text-zinc-200">
                marcos de referencia metodológicos y educativos
              </strong>{" "}
              para apoyar el trabajo del entrenador.
            </p>
            <p>
              <strong className="text-zinc-200">
                MiGymBrou no presta servicios médicos, diagnósticos clínicos ni
                consulta nutricional clínica
              </strong>
              , no sustituye la valoración de un médico o nutriólogo titulado y{" "}
              <strong className="text-zinc-200">
                no garantiza resultados físicos, estéticos ni de rendimiento
              </strong>
              . Las rutinas, cargas y planes alimenticios son responsabilidad
              exclusiva del Coach que los prescribe (o del Alumno en modo
              independiente). Cada usuario debe consultar a un profesional de la
              salud antes de iniciar actividad física o cambios dietéticos,
              especialmente ante lesiones, embarazo o padecimientos crónicos.
            </p>
          </div>
        </section>

        {/* 5. Programa de Referidos y Códigos Promocionales */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              5. Programa de Referidos y Códigos Promocionales
            </h2>
          </div>
          <div className="space-y-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-zinc-200">
                  Uso único al registrarse:
                </strong>{" "}
                los códigos de referido o promocionales aplican exclusivamente al
                crear la cuenta por primera vez (una vez por usuario; sin uso
                retroactivo ni auto-referido).
              </li>
              <li>
                <strong className="text-zinc-200">
                  Descuento del Coach invitado:
                </strong>{" "}
                válido únicamente en el <strong>primer mes pagado</strong> de un
                plan de pago; las renovaciones posteriores se cobran al precio
                regular vigente.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Cola mensual consecutiva del Coach padrino:
                </strong>{" "}
                cada referido que complete el pago de su suscripción genera 1
                recompensa mensual que se aplica{" "}
                <strong>1 por mes en meses consecutivos</strong> (nunca se
                apilan dos descuentos en un mismo mes), con tope operativo de{" "}
                <strong>12 a 24 recompensas concluidas</strong> por coach.
              </li>
              <li>
                <strong className="text-zinc-200">
                  Cambios de plan y prohibición de reembolso en efectivo:
                </strong>{" "}
                en <em>upgrade</em>, las recompensas pendientes se calculan sobre
                el plan en que se generaron; en <em>downgrade</em>, se ajustan al
                plan actual vigente. Nunca se generan saldos negativos ni
                reembolsos en efectivo.
              </li>
            </ul>
          </div>
        </section>

        {/* 6. Verificación de Identidad (15 Días) */}
        <section className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              6. Verificación Obligatoria de Identidad y Rostro (Plazo de 15 Días)
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              Para proteger a la comunidad, acreditar la autenticidad de los
              entrenadores y evitar el abuso de múltiples cuentas gratuitas, todo
              Coach dispone de un plazo de{" "}
              <strong className="text-zinc-200">15 días naturales</strong> desde
              su registro para enviar su{" "}
              <strong className="text-zinc-200">
                Identificación Oficial vigente (frente y reverso)
              </strong>{" "}
              y su <strong className="text-zinc-200">prueba de rostro</strong>.
            </p>
            <p>
              Si el plazo vence sin completar el envío, el acceso operativo del
              panel se restringirá temporalmente hasta recibir y validar la
              documentación.
            </p>
          </div>
        </section>

        {/* 7. Moderación, Suspensión, Baja y Estados 24h */}
        <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-base font-semibold text-white sm:text-lg">
              7. Propiedad Intelectual, Estados (24h), Moderación y Baja de Cuenta
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            <p>
              La marca <strong className="text-zinc-200">MiGymBrou</strong>, su
              diseño, código fuente e interfaz son propiedad intelectual
              protegida. Queda prohibida su copia, ingeniería inversa o uso no
              autorizado.
            </p>
            <p>
              <strong className="text-zinc-200">
                Contenido generado por usuarios y Estados (24h):
              </strong>{" "}
              Coaches y Alumnos son los únicos responsables de los textos,
              fotografías, diplomas y{" "}
              <strong>Estados Temporales de 24 horas</strong> que publiquen. El
              autor controla la audiencia de cada estado (
              <em>Vínculos activos</em>, <em>Seguidores</em> o <em>Solo yo</em>),
              puede cambiarla o eliminarlo en cualquier momento y se obliga a no
              publicar contenido ofensivo, ilegal, engañoso ni datos o imágenes
              de terceros sin autorización.
            </p>
            <p>
              <strong className="text-zinc-200">
                Moderación, suspensión y baja definitiva:
              </strong>{" "}
              MiGymBrou podrá retirar contenido reportado, emitir advertencias,
              suspender temporalmente o dar de baja definitivamente cuentas ante
              fraude, abuso, acoso, suplantación de identidad, documentación o
              diplomas apócrifos o violación a estos Términos. En caso de baja
              por infracción grave no proceden devoluciones sobre ciclos ya
              devengados.
            </p>
            <p>
              <strong className="text-zinc-200">
                Aceptación electrónica trazable y contacto:
              </strong>{" "}
              la aceptación de esta versión (
              <span className="font-mono text-zinc-200">
                {CURRENT_TERMS_VERSION}
              </span>
              ) se registra electrónicamente con fecha, hora UTC y metadatos
              técnicos. Para soporte, reportes o aclaraciones conforme a PROFECO,
              escribe a{" "}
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

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5 text-xs text-zinc-400">
          <Link
            href="/privacidad"
            className="inline-flex h-9 items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            Consultar Aviso de Privacidad ({CURRENT_PRIVACY_VERSION}) →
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
