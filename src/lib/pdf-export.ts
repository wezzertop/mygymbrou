import {
  Appointment,
  BodyAssessment,
  CoachStudentRecord,
  CoachStudentRelation,
  NutritionPlan,
  Profile,
  WorkoutPlan,
} from "@/types/database";
import { getPlanCapabilities } from "@/lib/saas-plans";

export type PdfExportSection =
  | "full"
  | "workout"
  | "diet"
  | "progress"
  | "appointments";

export interface StudentPdfPayload {
  section: PdfExportSection;
  coach: Profile;
  student: CoachStudentRelation;
  record?: CoachStudentRecord;
  workout?: WorkoutPlan;
  diet?: NutritionPlan;
  assessments: BodyAssessment[];
  appointments: Appointment[];
}

const WEEKDAY_NAMES: Record<number, string> = {
  0: "Dom",
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
};

const SECTION_TITLES: Record<PdfExportSection, string> = {
  full: "Reporte Integral del Expediente",
  workout: "Reporte de Rutina de Entrenamiento",
  diet: "Reporte de Plan Nutricional / Dieta",
  progress: "Reporte de Progreso Antropométrico",
  appointments: "Agenda de Citas y Evaluaciones",
};

function esc(value?: string | number | null): string {
  if (value === undefined || value === null) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtNum(val?: number, suffix = ""): string {
  if (val === undefined || val === null || Number.isNaN(val)) return "—";
  return `${val}${suffix}`;
}

function fmtDelta(current?: number | null, initial?: number | null, unit = ""): string {
  if (
    current === undefined ||
    current === null ||
    initial === undefined ||
    initial === null ||
    Number.isNaN(current) ||
    Number.isNaN(initial)
  ) {
    return "";
  }
  const diff = Number((current - initial).toFixed(1));
  if (diff === 0) return "Sin cambio";
  return `${diff > 0 ? "+" : ""}${diff}${unit}`;
}

function renderWorkoutHtml(workout?: WorkoutPlan): string {
  if (!workout) {
    return `
      <section class="section">
        <h2 class="section-title">Plan de Entrenamiento</h2>
        <p class="empty">Sin rutina activa asignada por el momento.</p>
      </section>`;
  }

  const daysHtml = workout.days
    .map((day) => {
      const weekdays = (day.assigned_weekdays || [])
        .map((d) => WEEKDAY_NAMES[d] || "")
        .filter(Boolean)
        .join(", ");

      const rows =
        day.exercises.length > 0
          ? day.exercises
              .map(
                (ex, idx) => `
          <tr>
            <td class="num">${idx + 1}</td>
            <td>
              <strong>${esc(ex.name)}</strong>
              ${ex.coach_notes ? `<div class="note">Nota coach: ${esc(ex.coach_notes)}</div>` : ""}
              ${ex.instructions ? `<div class="note">${esc(ex.instructions)}</div>` : ""}
            </td>
            <td><span class="tag">${esc(ex.muscle_group)}</span></td>
            <td class="mono">${esc(ex.sets)} × ${esc(ex.reps)}</td>
            <td class="mono">${esc(ex.rest_seconds)}s</td>
            <td>${esc(ex.target_weight_or_rpe || "—")}</td>
          </tr>`
              )
              .join("")
          : `<tr><td colspan="6" class="empty">Sin ejercicios registrados para este día.</td></tr>`;

      return `
        <div class="subcard">
          <div class="subcard-head">
            <div>
              <strong>Día ${day.day_number}: ${esc(day.title)}</strong>
              ${day.focus_area ? `<span class="muted"> · ${esc(day.focus_area)}</span>` : ""}
            </div>
            <div class="meta-pills">
              ${weekdays ? `<span class="pill">${esc(weekdays)}</span>` : ""}
              ${day.estimated_minutes ? `<span class="pill">${day.estimated_minutes} min</span>` : ""}
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:28px">#</th>
                <th>Ejercicio</th>
                <th style="width:92px">Músculo</th>
                <th style="width:86px">Series × Reps</th>
                <th style="width:70px">Descanso</th>
                <th style="width:90px">Carga / RPE</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    })
    .join("");

  return `
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Plan de Entrenamiento · ${esc(workout.title)}</h2>
        <span class="pill-emerald">${esc(workout.level.toUpperCase())}</span>
      </div>
      ${workout.description ? `<p class="lead">${esc(workout.description)}</p>` : ""}
      ${daysHtml}
    </section>`;
}

function renderClinicalRecordHtml(
  record?: CoachStudentRecord,
  student?: CoachStudentRelation
): string {
  const goals =
    record?.goals && record.goals.length > 0
      ? record.goals
      : student?.initial_goals && student.initial_goals.length > 0
      ? student.initial_goals
      : student?.fitness_goal
      ? [student.fitness_goal]
      : [];

  if (!record && goals.length === 0) {
    return "";
  }

  const goalTags = goals
    .map((g) => `<span class="tag" style="margin-right:4px;margin-bottom:4px">${esc(g)}</span>`)
    .join("");

  return `
    <section class="section">
      <h2 class="section-title">Ficha Clínica, Experiencia y Objetivos</h2>
      ${goalTags ? `<div style="margin-bottom:10px">${goalTags}</div>` : ""}
      <div class="clinical-grid">
        <div class="clinical-box">
          <span>Lesiones previas / actuales</span>
          <strong>${
            record?.has_injuries
              ? esc(record.injuries_detail || "Sí (sin detalle)")
              : "Ninguna reportada"
          }</strong>
        </div>
        <div class="clinical-box">
          <span>Condiciones médicas / crónicas</span>
          <strong>${
            record?.has_chronic_conditions
              ? esc(record.chronic_conditions_detail || "Sí (sin detalle)")
              : "Ninguna reportada"
          }</strong>
        </div>
        <div class="clinical-box">
          <span>Medicamentos actuales</span>
          <strong>${
            record?.takes_medications
              ? esc(record.medications_detail || "Sí (sin detalle)")
              : "Ninguno"
          }</strong>
        </div>
        <div class="clinical-box">
          <span>Alergias / intolerancias</span>
          <strong>${esc(record?.allergies || "Sin alergias registradas")}</strong>
        </div>
        <div class="clinical-box">
          <span>Suplementación actual</span>
          <strong>${esc(record?.current_supplements || "Ninguna")}</strong>
        </div>
        <div class="clinical-box">
          <span>Experiencia y disponibilidad</span>
          <strong>${esc(
            [
              record?.gym_experience,
              record?.available_days_per_week
                ? `${record.available_days_per_week} días/sem`
                : null,
              record?.session_duration_hours,
            ]
              .filter(Boolean)
              .join(" · ") || "Por definir"
          )}</strong>
        </div>
      </div>
      ${
        record?.initial_coach_notes
          ? `<div class="note-box"><strong>Notas iniciales del Coach:</strong> ${esc(
              record.initial_coach_notes
            )}</div>`
          : ""
      }
    </section>`;
}

function renderDietHtml(
  diet?: NutritionPlan,
  record?: CoachStudentRecord
): string {
  const allergyBanner =
    record?.allergies || record?.current_supplements
      ? `<div class="alert-box">
          ${
            record?.allergies
              ? `<div><strong>Alergias / Restricciones alimentarias:</strong> ${esc(
                  record.allergies
                )}</div>`
              : ""
          }
          ${
            record?.current_supplements
              ? `<div><strong>Suplementación actual:</strong> ${esc(
                  record.current_supplements
                )}</div>`
              : ""
          }
        </div>`
      : "";

  if (!diet) {
    return `
      <section class="section">
        <h2 class="section-title">Plan Nutricional / Dieta</h2>
        ${allergyBanner}
        <p class="empty">Sin plan nutricional activo asignado por el momento.</p>
      </section>`;
  }

  const mealsHtml = diet.meals
    .map(
      (m) => `
      <tr>
        <td>
          <strong>${esc(m.meal_time)}</strong>
          ${m.suggested_hour ? `<div class="note">${esc(m.suggested_hour)}</div>` : ""}
        </td>
        <td>
          ${esc(m.foods_description)}
          ${m.exchange_options ? `<div class="note">Equivalencias: ${esc(m.exchange_options)}</div>` : ""}
        </td>
        <td class="mono" style="white-space:nowrap">
          ${m.calories !== undefined && m.calories !== null ? `${m.calories} kcal` : "—"}
          ${
            m.protein_g !== undefined && m.protein_g !== null
              ? `<div class="note">P:${m.protein_g}g · C:${m.carbs_g ?? 0}g · G:${m.fats_g ?? 0}g</div>`
              : ""
          }
        </td>
      </tr>`
    )
    .join("");

  const imageBlock = diet.image_url
    ? `<div class="diet-image-wrap">
        <img src="${esc(diet.image_url)}" alt="${esc(diet.title)}" />
      </div>`
    : "";

  return `
    <section class="section">
      <h2 class="section-title">Plan Nutricional · ${esc(diet.title)}</h2>
      ${allergyBanner}
      ${diet.notes ? `<p class="lead">${esc(diet.notes)}</p>` : ""}
      ${imageBlock}
      <div class="kpi-grid kpi-5">
        <div class="kpi"><span>Calorías</span><strong>${diet.daily_calories} kcal</strong></div>
        <div class="kpi"><span>Proteína</span><strong>${diet.protein_g} g</strong></div>
        <div class="kpi"><span>Carbohidratos</span><strong>${diet.carbs_g} g</strong></div>
        <div class="kpi"><span>Grasas</span><strong>${diet.fats_g} g</strong></div>
        <div class="kpi"><span>Hidratación</span><strong>${diet.water_liters} L</strong></div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:120px">Comida</th>
            <th>Alimentos y equivalencias</th>
            <th style="width:130px">Macros / kcal</th>
          </tr>
        </thead>
        <tbody>${mealsHtml}</tbody>
      </table>
    </section>`;
}

function renderWeightTrendSvg(chronological: BodyAssessment[]): string {
  if (chronological.length < 2) return "";
  const width = 720;
  const height = 140;
  const padX = 36;
  const padY = 20;
  const weights = chronological.map((a) => a.weight_kg);
  const minW = Math.min(...weights) - 1;
  const maxW = Math.max(...weights) + 1;
  const span = Math.max(maxW - minW, 1);

  const points = chronological.map((a, idx) => {
    const x =
      padX + (idx / (chronological.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((a.weight_kg - minW) / span) * (height - padY * 2);
    return { x, y, weight: a.weight_kg, date: a.assessment_date };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const dots = points
    .map(
      (p) => `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#10b981" stroke="#ffffff" stroke-width="1.5" />
      <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${p.weight}kg</text>
      <text x="${p.x.toFixed(1)}" y="${height - 4}" text-anchor="middle" font-size="8.5" fill="#64748b">${esc(p.date.slice(5))}</text>`
    )
    .join("");

  return `
    <div class="chart-box">
      <div class="chart-title">Evolución visual de peso corporal (kg)</div>
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="140" xmlns="http://www.w3.org/2000/svg">
        <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="#e2e8f0" stroke-width="1" />
        <polyline fill="none" stroke="#10b981" stroke-width="2.5" points="${polyline}" />
        ${dots}
      </svg>
    </div>`;
}

function renderProgressHtml(assessments: BodyAssessment[]): string {
  if (assessments.length === 0) {
    return `
      <section class="section">
        <h2 class="section-title">Progreso Antropométrico</h2>
        <p class="empty">Aún no se registran evaluaciones corporales para este alumno.</p>
      </section>`;
  }

  const sorted = [...assessments].sort((a, b) =>
    b.assessment_date.localeCompare(a.assessment_date)
  );
  const chronological = [...sorted].reverse();
  const latest = sorted[0];
  const initial = sorted[sorted.length - 1];

  const latestBmi =
    latest.height_cm && latest.height_cm > 0
      ? Number((latest.weight_kg / Math.pow(latest.height_cm / 100, 2)).toFixed(1))
      : undefined;

  const perimeters: Array<{ label: string; init?: number; curr?: number }> = [
    { label: "Pecho / Tórax", init: initial.chest_cm, curr: latest.chest_cm },
    { label: "Espalda", init: initial.back_width_cm, curr: latest.back_width_cm },
    { label: "Cintura", init: initial.waist_cm, curr: latest.waist_cm },
    { label: "Abdomen", init: initial.abdomen_cm, curr: latest.abdomen_cm },
    { label: "Cadera / Glúteo", init: initial.hip_cm, curr: latest.hip_cm },
    { label: "Brazo Izq.", init: initial.bicep_left_cm, curr: latest.bicep_left_cm },
    { label: "Brazo Der.", init: initial.bicep_right_cm, curr: latest.bicep_right_cm },
    { label: "Muslo Izq.", init: initial.thigh_left_cm, curr: latest.thigh_left_cm },
    { label: "Muslo Der.", init: initial.thigh_right_cm, curr: latest.thigh_right_cm },
    { label: "Pantorrilla", init: initial.calf_cm, curr: latest.calf_cm },
  ].filter(
    (p) =>
      (p.init !== undefined && p.init !== null) ||
      (p.curr !== undefined && p.curr !== null)
  );

  const perimeterCompareHtml =
    perimeters.length > 0
      ? `
      <div style="margin-bottom:12px">
        <div class="sub-heading">Comparativa de Perímetros (Inicial vs. Actual)</div>
        <table>
          <thead>
            <tr>
              <th>Zona</th>
              <th>Inicial (${esc(initial.assessment_date)})</th>
              <th>Actual (${esc(latest.assessment_date)})</th>
              <th>Cambio</th>
            </tr>
          </thead>
          <tbody>
            ${perimeters
              .map(
                (p) => `
              <tr>
                <td><strong>${esc(p.label)}</strong></td>
                <td class="mono">${fmtNum(p.init, " cm")}</td>
                <td class="mono"><strong>${fmtNum(p.curr, " cm")}</strong></td>
                <td class="mono">${
                  sorted.length > 1 ? esc(fmtDelta(p.curr, p.init, " cm") || "—") : "Base inicial"
                }</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>`
      : "";

  const rows = sorted
    .map(
      (a) => `
      <tr>
        <td class="mono">${esc(a.assessment_date)}</td>
        <td class="mono"><strong>${fmtNum(a.weight_kg, " kg")}</strong></td>
        <td class="mono">${fmtNum(a.body_fat_percentage, "%")}</td>
        <td class="mono">${fmtNum(a.muscle_mass_kg, " kg")}</td>
        <td class="mono">${fmtNum(a.waist_cm, " cm")}</td>
        <td class="mono">${fmtNum(a.hip_cm, " cm")}</td>
        <td class="mono">${fmtNum(a.chest_cm, " cm")}</td>
        <td>${esc(a.coach_analysis_notes || "—")}</td>
      </tr>`
    )
    .join("");

  return `
    <section class="section">
      <h2 class="section-title">Progreso Antropométrico (${sorted.length} evaluación${sorted.length === 1 ? "" : "es"})</h2>
      <div class="kpi-grid kpi-5">
        <div class="kpi">
          <span>Peso actual</span>
          <strong>${fmtNum(latest.weight_kg, " kg")}</strong>
          <small>${sorted.length > 1 ? fmtDelta(latest.weight_kg, initial.weight_kg, " kg") : "Base inicial"}</small>
        </div>
        <div class="kpi">
          <span>IMC</span>
          <strong>${fmtNum(latestBmi)}</strong>
          <small>${latest.height_cm ? `Est. ${latest.height_cm} cm` : "Sin estatura"}</small>
        </div>
        <div class="kpi">
          <span>Grasa corporal</span>
          <strong>${fmtNum(latest.body_fat_percentage, "%")}</strong>
          <small>${sorted.length > 1 ? fmtDelta(latest.body_fat_percentage, initial.body_fat_percentage, "%") : "Base inicial"}</small>
        </div>
        <div class="kpi">
          <span>Masa muscular</span>
          <strong>${fmtNum(latest.muscle_mass_kg, " kg")}</strong>
          <small>${sorted.length > 1 ? fmtDelta(latest.muscle_mass_kg, initial.muscle_mass_kg, " kg") : "Base inicial"}</small>
        </div>
        <div class="kpi">
          <span>Cintura</span>
          <strong>${fmtNum(latest.waist_cm, " cm")}</strong>
          <small>${sorted.length > 1 ? fmtDelta(latest.waist_cm, initial.waist_cm, " cm") : "Base inicial"}</small>
        </div>
      </div>
      ${renderWeightTrendSvg(chronological)}
      ${perimeterCompareHtml}
      <div class="sub-heading">Historial de Evaluaciones</div>
      <table>
        <thead>
          <tr>
            <th style="width:82px">Fecha</th>
            <th style="width:68px">Peso</th>
            <th style="width:64px">% Grasa</th>
            <th style="width:72px">Músculo</th>
            <th style="width:64px">Cintura</th>
            <th style="width:64px">Cadera</th>
            <th style="width:60px">Pecho</th>
            <th>Notas del Coach</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
}

function renderAppointmentsHtml(appointments: Appointment[]): string {
  const sorted = [...appointments].sort((a, b) =>
    b.scheduled_at.localeCompare(a.scheduled_at)
  );
  if (sorted.length === 0) {
    return `
      <section class="section">
        <h2 class="section-title">Agenda de Citas</h2>
        <p class="empty">Sin citas registradas para este alumno.</p>
      </section>`;
  }

  const rows = sorted
    .map((apt) => {
      const statusLabel =
        apt.status === "scheduled"
          ? "Programada"
          : apt.status === "completed"
          ? "Completada"
          : "Cancelada";
      const dateStr = new Date(apt.scheduled_at).toLocaleString("es-MX", {
        dateStyle: "medium",
        timeStyle: "short",
      });
      return `
        <tr>
          <td class="mono" style="white-space:nowrap">${esc(dateStr)}</td>
          <td><strong>${esc(apt.title)}</strong>${apt.notes ? `<div class="note">${esc(apt.notes)}</div>` : ""}</td>
          <td>${esc(apt.location_or_link)}</td>
          <td><span class="tag">${statusLabel}</span></td>
        </tr>`;
    })
    .join("");

  return `
    <section class="section">
      <h2 class="section-title">Agenda de Citas (${sorted.length})</h2>
      <table>
        <thead>
          <tr>
            <th style="width:140px">Fecha y hora</th>
            <th>Motivo e indicaciones</th>
            <th style="width:160px">Ubicación / Enlace</th>
            <th style="width:86px">Estado</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
}

export function exportStudentPdf(payload: StudentPdfPayload): void {
  if (typeof window === "undefined") return;

  const {
    section,
    coach,
    student,
    record,
    workout,
    diet,
    assessments,
    appointments,
  } = payload;
  const docTitle = `${SECTION_TITLES[section]} — ${student.invited_name}`;
  const generatedAt = new Date().toLocaleDateString("es-MX", {
    dateStyle: "long",
  });

  const bodySections: string[] = [];
  if (section === "full") {
    const clinicalHtml = renderClinicalRecordHtml(record, student);
    if (clinicalHtml) bodySections.push(clinicalHtml);
  }
  if (section === "full" || section === "progress") {
    bodySections.push(renderProgressHtml(assessments));
  }
  if (section === "full" || section === "workout") {
    bodySections.push(renderWorkoutHtml(workout));
  }
  if (section === "full" || section === "diet") {
    bodySections.push(renderDietHtml(diet, record));
  }
  if (section === "full" || section === "appointments") {
    bodySections.push(renderAppointmentsHtml(appointments));
  }

  const caps = getPlanCapabilities(coach.saas_plan_tier);
  const brandTitle = caps.canBrandPdfReports
    ? coach.brand_name || coach.full_name || "Coach Profesional"
    : "MiGymBrou";
  const brandEyebrow = caps.canWhiteLabelStudio
    ? `${brandTitle} · Estudio / Marca Blanca`
    : caps.canBrandPdfReports
    ? `${brandTitle} · Coaching Profesional`
    : "MiGymBrou · Reporte Estándar";
  const rightBrandLabel = caps.canWhiteLabelStudio
    ? brandTitle
    : caps.canBrandPdfReports
    ? `${brandTitle} · MiGymBrou`
    : "MiGymBrou";
  const footerLeft = caps.canWhiteLabelStudio
    ? `${brandTitle} · Documento confidencial para uso exclusivo del alumno.`
    : caps.canBrandPdfReports
    ? `Emitido por ${brandTitle} con MiGymBrou · Documento confidencial para uso exclusivo del alumno.`
    : "Generado con MiGymBrou (Plan Inicio / Free) · Documento confidencial para uso exclusivo del alumno.";
  const coachLogoHtml =
    caps.canBrandPdfReports && coach.avatar_url
      ? `<img src="${esc(coach.avatar_url)}" alt="${esc(brandTitle)}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1px solid #cbd5e1;flex-shrink:0;" />`
      : "";

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc { max-width: 820px; margin: 0 auto; padding: 20px; }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #10b981;
      padding-bottom: 14px;
      margin-bottom: 18px;
      gap: 16px;
    }
    .brand-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #059669;
      margin: 0 0 4px;
    }
    .brand-title { font-size: 20px; font-weight: 800; margin: 0; color: #09090b; }
    .brand-sub { font-size: 11px; color: #475569; margin: 2px 0 0; }
    .doc-meta { text-align: right; font-size: 11px; color: #475569; }
    .doc-meta strong { display: block; font-size: 13px; color: #09090b; }
    .student-card {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 20px;
    }
    .student-card span { display: block; font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; }
    .student-card strong { display: block; font-size: 12px; color: #0f172a; margin-top: 2px; }
    .section { margin-bottom: 22px; page-break-inside: avoid; }
    .section-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .section-title {
      font-size: 14px;
      font-weight: 800;
      color: #09090b;
      margin: 0 0 10px;
      padding-left: 10px;
      border-left: 3px solid #10b981;
    }
    .lead { margin: 0 0 12px; color: #475569; font-size: 11.5px; }
    .empty {
      padding: 12px 14px;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      color: #64748b;
      font-size: 11.5px;
    }
    .kpi-grid { display: grid; gap: 10px; margin-bottom: 12px; }
    .kpi-4 { grid-template-columns: repeat(4, 1fr); }
    .kpi-5 { grid-template-columns: repeat(5, 1fr); }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px;
      background: #f8fafc;
    }
    .kpi span { display: block; font-size: 10px; color: #64748b; }
    .kpi strong { display: block; font-size: 15px; color: #09090b; margin-top: 2px; }
    .kpi small { display: block; font-size: 10px; color: #059669; font-weight: 600; margin-top: 2px; }
    .clinical-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
    .clinical-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
    .clinical-box span { display: block; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .clinical-box strong { display: block; font-size: 11.5px; color: #0f172a; margin-top: 2px; }
    .note-box { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 9px 11px; font-size: 11px; color: #065f46; }
    .alert-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 9px 11px; font-size: 11px; color: #92400e; margin-bottom: 10px; display: flex; flex-direction: column; gap: 4px; }
    .diet-image-wrap { margin-bottom: 12px; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; max-height: 200px; }
    .diet-image-wrap img { width: 100%; height: 200px; object-fit: cover; display: block; }
    .chart-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; margin-bottom: 12px; }
    .chart-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; margin-bottom: 4px; }
    .sub-heading { font-size: 11px; font-weight: 700; color: #334155; margin: 10px 0 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    .subcard {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .subcard-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 12px;
      background: #0f172a;
      color: #ffffff;
      font-size: 12px;
    }
    .muted { color: #94a3b8; font-weight: 400; }
    .meta-pills { display: flex; gap: 6px; }
    .pill {
      background: rgba(255,255,255,0.12);
      color: #e2e8f0;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
    }
    .pill-emerald {
      background: #d1fae5;
      color: #065f46;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th {
      text-align: left;
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      padding: 7px 9px;
      border-bottom: 1px solid #cbd5e1;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    td {
      padding: 7px 9px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    .num { color: #64748b; font-weight: 700; text-align: center; }
    .mono { font-variant-numeric: tabular-nums; }
    .note { color: #64748b; font-size: 10px; margin-top: 2px; }
    .tag {
      display: inline-block;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
    }
    .footer {
      margin-top: 26px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
      gap: 12px;
    }
    .print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 14px;
    }
    .print-btn {
      background: #10b981;
      color: #0a0a0a;
      border: none;
      border-radius: 999px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      .print-bar { display: none !important; }
      .doc { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="doc">
    <div class="print-bar">
      <button class="print-btn" onclick="window.print()">Guardar como PDF / Imprimir</button>
    </div>

    <header class="topbar">
      <div style="display:flex;align-items:center;gap:12px;">
        ${coachLogoHtml}
        <div>
          <p class="brand-eyebrow">${esc(brandEyebrow)}</p>
          <h1 class="brand-title">${esc(SECTION_TITLES[section])}</h1>
          <p class="brand-sub">Coach: ${esc(coach.full_name)}${coach.specialty ? ` · ${esc(coach.specialty)}` : ""}</p>
        </div>
      </div>
      <div class="doc-meta">
        <strong>${esc(rightBrandLabel)}</strong>
        <span>Emitido el ${esc(generatedAt)}</span>
      </div>
    </header>

    <div class="student-card">
      <div><span>Alumno</span><strong>${esc(student.invited_name)}</strong></div>
      <div><span>Objetivo</span><strong>${esc(student.fitness_goal || "General")}</strong></div>
      <div><span>Plan</span><strong>${esc(student.subscription_plan_name)}</strong></div>
      <div><span>Correo</span><strong>${esc(student.invited_email)}</strong></div>
    </div>

    ${bodySections.join("")}

    <footer class="footer">
      <span>${esc(footerLeft)}</span>
      <span>Consulta a un médico antes de iniciar cambios intensos en entrenamiento o dieta.</span>
    </footer>
  </div>
  <script>
    (function() {
      function triggerPrint() {
        var imgs = Array.prototype.slice.call(document.images || []);
        var pending = imgs.filter(function(img) { return !img.complete; });
        if (pending.length === 0) {
          setTimeout(function() { window.print(); }, 250);
          return;
        }
        var done = false;
        function finish() {
          if (done) return;
          done = true;
          setTimeout(function() { window.print(); }, 200);
        }
        var left = pending.length;
        pending.forEach(function(img) {
          img.addEventListener('load', function() { if (--left <= 0) finish(); });
          img.addEventListener('error', function() { if (--left <= 0) finish(); });
        });
        setTimeout(finish, 2500);
      }
      window.addEventListener('load', triggerPrint);
    })();
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=780");
  if (!win) {
    // Fallback con iframe oculto si el navegador bloqueó popups (el script interno dispara print())
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 60000);
    }
    return;
  }

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function buildFriendlyShareSummary(payload: StudentPdfPayload): string {
  const { coach, student, workout, diet, assessments, appointments } = payload;
  const lines: string[] = [
    `Hola ${student.invited_name.split(" ")[0]}, te comparto tu resumen actualizado de ${coach.brand_name || "MiGymBrou"}:`,
    "",
  ];

  const latest = [...assessments].sort((a, b) =>
    b.assessment_date.localeCompare(a.assessment_date)
  )[0];
  if (latest) {
    lines.push(
      `📊 Progreso (${latest.assessment_date}): Peso ${latest.weight_kg} kg${
        latest.body_fat_percentage !== undefined &&
        latest.body_fat_percentage !== null
          ? ` · Grasa ${latest.body_fat_percentage}%`
          : ""
      }${
        latest.muscle_mass_kg !== undefined && latest.muscle_mass_kg !== null
          ? ` · Músculo ${latest.muscle_mass_kg} kg`
          : ""
      }`
    );
  }

  if (workout) {
    lines.push(
      `🏋️ Rutina activa: ${workout.title} (${workout.days.length} día(s))`
    );
  }

  if (diet) {
    lines.push(
      `🥗 Plan nutricional: ${diet.title} — ${diet.daily_calories} kcal (P:${diet.protein_g}g · C:${diet.carbs_g}g · G:${diet.fats_g}g · Agua ${diet.water_liters}L)`
    );
  }

  const nextApt = appointments
    .filter((a) => a.status === "scheduled")
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
  if (nextApt) {
    lines.push(
      `📅 Próxima cita: ${nextApt.title} — ${new Date(
        nextApt.scheduled_at
      ).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })} (${
        nextApt.location_or_link
      })`
    );
  }

  lines.push("", `— ${coach.full_name} · MiGymBrou`);
  return lines.join("\n");
}
