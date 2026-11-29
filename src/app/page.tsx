import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Building2,
  CalendarCheck2,
  Check,
  Dumbbell,
  FileText,
  Radio,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
  X,
} from "lucide-react";
import {
  LandingHeaderAuth,
  LandingHeroAuthActions,
} from "@/components/LandingAuthControls";
import { PRICING_FOOTNOTE_MXN, SAAS_PLANS_MXN } from "@/lib/saas-plans";

const FEATURE_SHOWCASE_CARDS = [
  {
    badge: "Catálogo Visual · +870 Ejercicios",
    title: "Buscador inteligente con lenguaje real de gimnasio",
    desc: "Busca en español o inglés, sin tildes y como hablas en el gym (“press inclinado”, “pájaros”, “copa”, “predicador”, “remo T”). Filtra por músculo y equipo, alterna secuencias visuales Mujer/Hombre y arma rutinas multi-día con series, descansos y notas técnicas.",
    image: "/images/landing/smart-workouts.jpg",
    alt: "Atleta realizando press inclinado con mancuernas en gimnasio moderno",
    highlights: [
      "Secuencias visuales animadas Mujer / Hombre",
      "Filtros por grupo muscular, equipo y nivel",
      "Sube tus propias secuencias personalizadas",
    ],
  },
  {
    badge: "Expediente 360° · PDF + WhatsApp",
    title: "Reportes PDF con imágenes embebidas en 1 clic",
    desc: "Centraliza ficha clínica, alergias, objetivos múltiples, medidas antropométricas y citas en un solo expediente. Genera reportes PDF visuales con fotos de cada ejercicio o dieta y envíalos al instante por WhatsApp o mediante enlace público.",
    image: "/images/landing/pdf-whatsapp-reports.jpg",
    alt: "Coach revisando analíticas de progreso y reportes visuales en tablet y celular",
    highlights: [
      "PDFs visuales de Rutina, Dieta y Antropometría",
      "Envío directo por WhatsApp y enlace público /r/",
      "Marca blanca con tu logo en Plan Estudio",
    ],
  },
  {
    badge: "Vinculación @usuario · Estados 24h",
    title: "Conecta por @usuario y comparte Estados con privacidad",
    desc: "Invita correos nuevos con expediente inicial pre-cargado o busca alumnos registrados por @usuario con notificación in-app y aislamiento total multi-coach. Publica Estados de 24h con aro verde eligiendo quién los ve.",
    image: "/images/landing/community-statuses.jpg",
    alt: "Atletas revisando su progreso y estados en MiGymBrou después de entrenar",
    highlights: [
      "Privacidad granular: Vínculos activos, Seguidores o Solo yo",
      "Aro verde interactivo con menú Ver estado / Ver perfil",
      "Aislamiento real de datos si un alumno entrena con varios coaches",
    ],
  },
];

const EXTRA_CAPABILITIES = [
  {
    icon: CalendarCheck2,
    title: "Calendario con cápsulas visuales y Agenda",
    desc: "Visualiza cumplimiento real con cápsulas (Cumplió, Programada, Cita, Vence) sin falsas inasistencias en días previos a la rutina o de descanso, sincronizado sin desfases de zona horaria.",
  },
  {
    icon: Utensils,
    title: "Nutrición clara con alertas de alergias",
    desc: "Planes por tiempos de comida con macros, calorías, fotos, contador diario de agua y alertas automáticas visibles de alergias o restricciones registradas en el expediente.",
  },
  {
    icon: ShieldCheck,
    title: "Identidad verificada, Diplomas y Referidos",
    desc: "Verificación de identidad (ventana de 15 días), diplomas visibles en el directorio público y programa de referidos con recompensas automáticas en Stripe.",
  },
];

const COACH_PILLARS = [
  {
    title: "Cartera ilimitada e invitaciones inteligentes",
    desc: "Todos los planes incluyen alumnos ilimitados. Invita correos nuevos (con ficha clínica y medidas iniciales opcionales) o busca cuentas existentes por correo o @usuario.",
  },
  {
    title: "Expediente 360° con Medidas, Ficha, Rutina, Dieta y Citas",
    desc: "Registra peso, estatura, % grasa, músculo, perímetros completos y evolución mes contra mes. Gestiona citas, vencimientos y renovaciones desde la misma vista.",
  },
  {
    title: "Plantillas visuales y exportación instantánea",
    desc: "Asigna rutinas y dietas en segundos, descarga PDFs profesionales con imágenes embebidas y comparte el resumen o enlace interactivo por WhatsApp.",
  },
  {
    title: "Directorio público, Diplomas y Verificación",
    desc: "Recibe solicitudes de nuevos alumnos desde el directorio de Coaches verificados, respalda tus certificaciones y cobra/administra tu plan en MXN con Stripe.",
  },
];

const STUDENT_PILLARS = [
  {
    title: "Gratis para siempre: Independiente o Con Coach",
    desc: "Regístrate gratis para armar tus propias rutinas visuales y medir tu progreso, o acepta la invitación de tu Coach en un clic desde notificaciones in-app.",
  },
  {
    title: "Rutinas visuales con imágenes y temporizador",
    desc: "Consulta cada ejercicio con imágenes, grupo muscular, equipo, series, repeticiones, instrucciones en español, control de cargas y cronómetro de descanso.",
  },
  {
    title: "Nutrición práctica con alertas de seguridad",
    desc: "Revisa tus comidas, calorías, proteína, hidratación y alertas de alergias configuradas en tu expediente, además de exportar tu PDF visual cuando quieras.",
  },
  {
    title: "Calendario, Progreso y @usuario con privacidad",
    desc: "Marca sesiones completadas, registra avances de peso sin errores, consulta tus citas programadas y controla tu perfil público y Estados 24h.",
  },
];

const STUDIO_HIGHLIGHTS = [
  "Hasta 5 entrenadores operando bajo una misma marca",
  "Plantillas compartidas de rutinas y dietas para todo el equipo",
  "Reportes PDF Marca Blanca con el logo y color de tu estudio",
  "Alumnos ilimitados, 0% anuncios y analítica consolidada del estudio",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#060607] text-zinc-100">
      {/* Minimalist Sleek Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060607]/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 transition hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-zinc-950">
              <Dumbbell className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-white sm:text-base">
              MiGym<span className="text-emerald-400">Brou</span>
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[13px] font-medium text-zinc-400 md:flex"
          >
            <a href="#funcionalidades" className="transition hover:text-white">
              Funcionalidades
            </a>
            <a href="#coaches" className="transition hover:text-white">
              Para Coaches
            </a>
            <a href="#alumnos" className="transition hover:text-white">
              Para Alumnos
            </a>
            <a href="#estudios" className="transition hover:text-white">
              Estudios
            </a>
            <Link href="/coaches" className="transition hover:text-white">
              Directorio
            </Link>
            <a href="#planes" className="transition hover:text-white">
              Precios MXN
            </a>
          </nav>

          <LandingHeaderAuth />
        </div>
      </header>

      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_65%_50%_at_50%_-10%,rgba(0,255,144,0.14),transparent_70%)]"
        />

        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00FF90]" />
              Coaches · Alumnos Independientes · Estudios Multi-Coach
            </p>

            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-5xl lg:text-6xl">
              Todo tu entrenamiento, nutrición y seguimiento.{" "}
              <span className="text-zinc-400">
                En una sola app profesional.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              Catálogo visual de +870 ejercicios, dietas con alertas de alergias,
              expediente 360°, calendario inteligente, reportes PDF con imágenes
              por WhatsApp y Estados 24h. Alumnos ilimitados para Coaches y app
              100% gratis para Alumnos.
            </p>

            <div className="mt-8 flex justify-center">
              <LandingHeroAuthActions />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-zinc-500">
              <Link
                href="/coaches"
                className="inline-flex items-center gap-1 text-zinc-300 transition hover:text-white"
              >
                Explorar Coaches certificados
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">
                ·
              </span>
              <Link
                href="/auth/register-student"
                className="text-emerald-400 transition hover:text-emerald-300"
              >
                Registro Alumno Gratis
              </Link>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">
                ·
              </span>
              <Link href="/student" className="transition hover:text-amber-300">
                Ver Demo Alumno
              </Link>
              <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">
                ·
              </span>
              <Link href="/coach" className="transition hover:text-amber-300">
                Ver Demo Coach
              </Link>
            </div>
          </div>

          {/* Unobstructed Hero Editorial Photograph */}
          <div className="mt-12 sm:mt-16">
            <div className="overflow-hidden rounded-2xl bg-[#0e0f12] ring-1 ring-white/10">
              <img
                src="/images/landing/hero-athlete.jpg"
                alt="Atleta entrenando fuerza con barra en gimnasio boutique"
                className="aspect-[16/10] w-full object-cover object-center sm:aspect-[16/9]"
              />
            </div>

            {/* Clean 4-Column Value Bar BELOW the photo */}
            <div className="mt-6 grid grid-cols-1 divide-y divide-white/[0.08] border-y border-white/[0.08] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <div className="py-4 sm:px-5 sm:py-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users className="h-4 w-4 text-[#00FF90]" />
                  Alumnos ilimitados
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  En todos los planes de Coach, incluido Inicio Free ($0 MXN).
                </p>
              </div>
              <div className="py-4 sm:px-5 sm:py-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Search className="h-4 w-4 text-[#00FF90]" />
                  +870 ejercicios visuales
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Buscador inteligente en español/inglés con secuencias Mujer/Hombre.
                </p>
              </div>
              <div className="py-4 sm:px-5 sm:py-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileText className="h-4 w-4 text-[#00FF90]" />
                  PDFs con fotos + WhatsApp
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Exporta rutinas, dietas y expedientes listos para compartir en 1 clic.
                </p>
              </div>
              <div className="py-4 sm:px-5 sm:py-5">
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-[#00FF90]" />
                  Gratis para Alumnos
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Entrena de forma independiente o vinculado con tu Coach verificado.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Feature Showcase — Everything MiGymBrou Actually Does */}
      <section
        id="funcionalidades"
        className="border-t border-white/[0.06] bg-[#0a0a0c] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Ecosistema Completo
            </p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
              Mucho más que rutinas: todo lo que tu operación fitness necesita.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Cada módulo está conectado en tiempo real entre Coach y Alumno para
              eliminar hojas de cálculo, PDFs perdidos y mensajes desordenados.
            </p>
          </div>

          {/* 3 Visual Editorial Feature Cards */}
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {FEATURE_SHOWCASE_CARDS.map((card) => (
              <article
                key={card.title}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e0f12] transition hover:border-emerald-500/30"
              >
                <div className="overflow-hidden bg-[#060607]">
                  <img
                    src={card.image}
                    alt={card.alt}
                    className="aspect-[4/3] w-full object-cover object-center transition duration-500 hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <span className="inline-flex w-fit items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    {card.badge}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold leading-snug text-white">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {card.desc}
                  </p>
                  <ul className="mt-5 space-y-2 border-t border-white/[0.07] pt-4 text-xs text-zinc-300">
                    {card.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00FF90]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          {/* 3 Compact Capability Cards */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {EXTRA_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-[#00FF90]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Chapter 01 — For Coaches (Clean Editorial Split) */}
      <section
        id="coaches"
        className="border-t border-white/[0.06] py-20 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl bg-[#0e0f12] ring-1 ring-white/10">
              <img
                src="/images/landing/coach-session.jpg"
                alt="Entrenador personal guiando a su alumna durante una sesión de fuerza"
                className="aspect-[4/3] w-full object-cover object-center"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              01 · Para Coaches y Entrenadores
            </p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
              Tu método profesional, operado sin hojas de cálculo.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Diseñado para entrenadores presenciales y online que quieren
              atender más alumnos en menos tiempo, con una presentación impecable.
            </p>

            <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {COACH_PILLARS.map((item) => (
                <div key={item.title} className="py-4">
                  <h3 className="text-sm font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href="/auth/register-coach"
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98] sm:h-12 sm:text-base"
              >
                Crear cuenta de Coach gratis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/coaches"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 transition hover:text-white sm:text-sm"
              >
                Ver directorio público
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 02 — For Students / Athletes (Clean Editorial Split Reversed) */}
      <section
        id="alumnos"
        className="border-t border-white/[0.06] bg-[#0a0a0c] py-20 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              02 · Para Alumnos y Atletas
            </p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
              Entrena solo o con Coach: del gimnasio a la cocina en un toque.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Olvídate de buscar PDFs perdidos en WhatsApp. Regístrate gratis,
              arma tu propio plan visual o vincula a tu Coach verificado para
              seguir rutinas, dieta, hidratación y avances en tiempo real.
            </p>

            <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {STUDENT_PILLARS.map((item) => (
                <div key={item.title} className="py-4">
                  <h3 className="text-sm font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href="/auth/register-student"
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#00FF90] px-5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.98] sm:h-12"
              >
                Crear cuenta Alumno gratis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/student/workouts"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 transition hover:text-white sm:text-sm"
              >
                Ver Demo de Rutina
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl bg-[#0e0f12] ring-1 ring-white/10">
              <img
                src="/images/landing/nutrition-editorial.jpg"
                alt="Plan nutricional saludable con salmón, espárragos, quinoa y aguacate"
                className="aspect-[4/3] w-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 03 — Refined Mobile Interface Preview */}
      <section className="border-t border-white/[0.06] py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
            <div className="space-y-5 lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
                03 · Experiencia Mobile-First
              </p>
              <h2 className="text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
                Pensada para usarse con el pulgar entre series.
              </h2>
              <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
                Navegación inferior nativa en iOS y Android, temporizador de
                descanso instantáneo, registro de cargas, estados 24h con aro
                verde y exportación a PDF/WhatsApp sin ruido visual.
              </p>

              <ul className="space-y-3 pt-1 text-sm text-zinc-300">
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-[#00FF90]" />
                  Checkboxes táctiles por serie, ejercicios y comidas diarias
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-[#00FF90]" />
                  Calendario con cápsulas visuales y sin marcas falsas de inasistencia
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-[#00FF90]" />
                  Alertas in-app de solicitudes de Coach, citas y vencimientos
                </li>
                <li className="flex items-center gap-2.5">
                  <Share2 className="h-4 w-4 shrink-0 text-[#00FF90]" />
                  Descarga PDF visual con imágenes y comparte directo a WhatsApp
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/student"
                  className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.98] sm:h-12"
                >
                  Ver Demo App Alumno
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/coach/students/student-1"
                  className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 px-5 text-sm font-medium text-zinc-200 transition hover:border-white/30 hover:text-white active:scale-[0.98] sm:h-12"
                >
                  Ver Demo Expediente 360°
                </Link>
              </div>
            </div>

            {/* Clean Architectural iPhone Preview */}
            <div className="flex justify-center lg:col-span-6">
              <div className="w-full max-w-[310px] rounded-[2.5rem] border border-white/15 bg-[#060607] p-4 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)]">
                <div className="mx-auto mb-5 h-1 w-14 rounded-full bg-zinc-800" />
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-[#00FF90] ring-2 ring-[#00FF90] ring-offset-2 ring-offset-[#060607]">
                        SR
                      </span>
                      <div>
                        <p className="text-[10px] text-zinc-500">
                          Hoy · Aro verde activo
                        </p>
                        <p className="text-sm font-semibold text-white">
                          Sofía Ramírez
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-400">
                      Cumplida
                    </span>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#0e0f12] p-3.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-emerald-400">
                      <Radio className="h-3 w-3" />
                      Nota de tu Coach
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                      -2.5 cm en abdomen y +0.7 kg de masa muscular este mes.
                      Lista para subir carga en tren inferior.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-white/[0.07] bg-[#0e0f12] p-3">
                      <p className="text-[10px] text-zinc-500">Peso actual</p>
                      <p className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                        62.4 kg
                      </p>
                      <p className="text-[10px] font-medium text-emerald-400">
                        -1.3 kg este mes
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#0e0f12] p-3">
                      <p className="text-[10px] text-zinc-500">Meta hoy</p>
                      <p className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                        1,850
                      </p>
                      <p className="text-[10px] font-medium text-zinc-400">
                        135g proteína · Sin lácteos
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#0e0f12] p-3.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-white">
                        Día 1 · Tren Inferior
                      </p>
                      <span className="text-[10px] font-medium text-emerald-400">
                        4 ejercicios · PDF
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Hip Thrust 4×10 · Descanso 120s
                    </p>
                  </div>

                  <div className="grid grid-cols-5 gap-1 rounded-xl border border-white/[0.06] bg-[#0a0a0c] px-2 py-2.5 text-center text-[10px] font-medium text-zinc-500">
                    <span className="text-emerald-400">Inicio</span>
                    <span>Rutina</span>
                    <span>Dieta</span>
                    <span>Progreso</span>
                    <span>Perfil</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 04 — Studio / Team Multi-Coach & White-Label */}
      <section
        id="estudios"
        className="border-t border-white/[0.06] bg-[#0a0a0c] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0e0f12]">
            <div className="grid items-center lg:grid-cols-12">
              <div className="p-6 sm:p-10 lg:col-span-6 lg:p-12">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
                  <Building2 className="h-3.5 w-3.5" />
                  04 · Plan Estudio / Team Multi-Coach
                </p>
                <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
                  Escala tu gimnasio o estudio boutique con tu propia marca.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
                  Opera hasta 5 entrenadores en un mismo ecosistema, comparte
                  bibliotecas de rutinas y dietas y entrega reportes PDF con el
                  logo y los colores de tu estudio.
                </p>

                <ul className="mt-6 space-y-2.5 text-xs text-zinc-200 sm:text-sm">
                  {STUDIO_HIGHLIGHTS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#00FF90]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="/auth/register-coach?plan=studio"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98]"
                  >
                    Empezar con Estudio / Team
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#planes"
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 transition hover:text-white sm:text-sm"
                  >
                    Comparar planes
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div className="h-full lg:col-span-6">
                <img
                  src="/images/landing/studio-team.jpg"
                  alt="Estudio fitness boutique con equipo de entrenadores guiando alumnos"
                  className="h-full min-h-[260px] w-full object-cover object-center"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Methodological Backing (ACSM, ISSN, NSCA, ISAK, PubMed) */}
      <section className="border-t border-white/[0.06] bg-[#060607] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Respaldo Metodológico Basado en Evidencia
            </p>
            <p className="mx-auto mt-2 max-w-2xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Estructuras de prescripción de carga, nutrición deportiva y evaluación
              antropométrica alineadas con referencias científicas internacionales.
            </p>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { code: "ACSM", label: "Prescripción de Ejercicio" },
              { code: "ISSN", label: "Nutrición Deportiva" },
              { code: "NSCA", label: "Fuerza y Acondicionamiento" },
              { code: "ISAK", label: "Antropometría Estándar" },
              { code: "PubMed", label: "Literatura Revisada" },
            ].map((org) => (
              <div
                key={org.code}
                className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0b0c0e] px-3 py-4 text-center last:col-span-2 sm:last:col-span-1"
              >
                <span className="text-sm font-bold tracking-tight text-white sm:text-base">
                  {org.code}
                </span>
                <span className="mt-1 text-[11px] text-zinc-400">
                  {org.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans & Pricing (MXN — IVA + Stripe incluidos) */}
      <section
        id="planes"
        className="border-t border-white/[0.06] bg-[#0a0a0c] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Planes en Pesos Mexicanos · Alumnos Ilimitados
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
              Alumnos ilimitados en todos los planes. Sin topes ni comisiones ocultas.
            </h2>
            <p className="mt-3 text-sm text-zinc-400 sm:text-base">
              IVA y comisión Stripe ya incluidos. Empieza gratis sin límite de alumnos y sube de plan cuando quieras plantillas ilimitadas, 0% anuncios, reportes PDF con tu marca o gestión de equipo.
            </p>
          </div>

          <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-3">
            {SAAS_PLANS_MXN.map((plan) => (
              <div
                key={plan.id}
                className={`relative flex h-full flex-col rounded-2xl border p-6 transition ${
                  plan.featured
                    ? "border-emerald-500/50 bg-[#111315] shadow-[0_20px_60px_-25px_rgba(16,185,129,0.28)]"
                    : "border-white/[0.08] bg-[#0e0f12] hover:border-white/15"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white">
                    {plan.name}
                  </h3>
                  {plan.badge && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <p className="mt-2 min-h-[36px] text-xs leading-relaxed text-zinc-400">
                  {plan.description}
                </p>

                <div className="mt-6 border-b border-white/[0.08] pb-6">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-semibold tracking-tight tabular-nums text-white">
                      {plan.priceLabel}
                    </span>
                    <span className="text-xs font-medium text-zinc-500">
                      {plan.period}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-zinc-400">
                    {plan.priceMxn === 0 ? "Sin tarjeta requerida" : "IVA incluido"} ·{" "}
                    <span className="text-emerald-400">{plan.studentLimitLabel}</span>
                  </p>
                </div>

                <div className="my-6 flex-1 space-y-4">
                  <ul className="space-y-2.5 text-xs text-zinc-200">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.excludedFeatures.length > 0 ? (
                    <div className="border-t border-white/[0.06] pt-3.5">
                      <ul className="space-y-2 text-[11px] text-zinc-500">
                        {plan.excludedFeatures.map((ex) => (
                          <li key={ex} className="flex items-start gap-2">
                            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600" />
                            <span>{ex}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="border-t border-white/[0.06] pt-3.5">
                      <p className="text-[11px] font-medium text-emerald-400">
                        {plan.coachLimitLabel || "Plan empresarial completo"}
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  href={`/auth/register-coach?plan=${plan.id}`}
                  className={`inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-xl px-5 text-sm font-semibold transition active:scale-[0.98] sm:h-12 ${
                    plan.featured
                      ? "bg-white text-zinc-950 hover:bg-zinc-200"
                      : "border border-white/15 bg-white/[0.03] text-white hover:border-white/30 hover:bg-white/[0.08]"
                  }`}
                >
                  {plan.ctaLabel}
                </Link>
              </div>
            ))}
          </div>

          <p className="mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed text-zinc-400">
            {PRICING_FOOTNOTE_MXN}
          </p>
        </div>
      </section>

      {/* Clean Minimalist Footer */}
      <footer className="border-t border-white/[0.06] bg-[#060607] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-zinc-300">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-zinc-950">
              <Dumbbell className="h-3.5 w-3.5" />
            </span>
            <span className="font-semibold text-white">MiGymBrou</span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-500">Coaches, Alumnos & Estudios</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <Link href="/coaches" className="transition hover:text-zinc-200">
              Directorio
            </Link>
            <Link href="/auth" className="transition hover:text-zinc-200">
              Iniciar sesión
            </Link>
            <Link
              href="/auth/register-coach"
              className="transition hover:text-zinc-200"
            >
              Registro Coach
            </Link>
            <Link
              href="/auth/register-student"
              className="transition hover:text-zinc-200"
            >
              Registro Alumno
            </Link>
            <Link href="/terminos" className="transition hover:text-zinc-200">
              Términos y Condiciones
            </Link>
            <Link href="/privacidad" className="transition hover:text-zinc-200">
              Privacidad
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
