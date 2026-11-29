import {
  Appointment,
  BodyAssessment,
  CoachStudentRecord,
  CoachStudentRelation,
  ExerciseLibraryItem,
  NutritionPlan,
  Profile,
  WorkoutExercise,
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
  exerciseLibrary?: ExerciseLibraryItem[];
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

function fmtDelta(
  current?: number | null,
  initial?: number | null,
  unit = ""
): string {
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

function resolveExerciseVisualMeta(
  ex: WorkoutExercise,
  gender: "female" | "male" = "female",
  library?: ExerciseLibraryItem[]
): {
  imageUrls: string[];
  equipment?: string;
  instructions?: string;
} {
  const libMatch = library?.find(
    (item) =>
      (ex.exercise_library_id && item.id === ex.exercise_library_id) ||
      item.name.toLowerCase() === ex.name.toLowerCase()
  );

  const urls: string[] = [];
  const pushUnique = (u?: string | null) => {
    const trimmed = u?.trim();
    if (!trimmed) return;
    if (!urls.includes(trimmed)) urls.push(trimmed);
  };

  const framesObj = ex.frames || libMatch?.frames;
  if (framesObj) {
    const preferred =
      framesObj[gender]?.length > 0
        ? framesObj[gender]
        : gender === "female"
        ? framesObj.male
        : framesObj.female;
    for (const f of (preferred || []).slice(0, 2)) {
      pushUnique(f.image_url);
    }
  }

  if (urls.length === 0) {
    pushUnique(ex.media_url);
    pushUnique(ex.demo_url);
    pushUnique(libMatch?.media_url);
  }

  return {
    imageUrls: urls.slice(0, 2),
    equipment: libMatch?.equipment,
    instructions: ex.instructions || libMatch?.instructions,
  };
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Invalid data URL"));
    };
    reader.onerror = () => reject(new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });
}

async function fetchImageAsDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }

  const tryFetch = async (target: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(target, {
        mode: "cors",
        credentials: "omit",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob.type.startsWith("image/") || blob.size === 0) {
        throw new Error("Empty or non-image blob");
      }
      return await blobToDataUrl(blob);
    } finally {
      clearTimeout(timer);
    }
  };

  // 1. Intento directo (rápido para GitHub Raw / CDN con CORS habilitado)
  try {
    return await tryFetch(url, 4500);
  } catch {
    // 2. Fallback a proxy seguro interno para resolver CORS
    try {
      const proxied = `/api/image-proxy?url=${encodeURIComponent(url)}`;
      return await tryFetch(proxied, 5500);
    } catch {
      return url;
    }
  }
}

async function preloadImagesMap(urls: string[]): Promise<Map<string, string>> {
  const unique = Array.from(
    new Set(urls.map((u) => u.trim()).filter(Boolean))
  );
  const map = new Map<string, string>();
  if (unique.length === 0) return map;

  // Procesar en lotes de 8 para no saturar conexiones del navegador
  const batchSize = 8;
  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const resolved = await Promise.all(
      batch.map(async (u) => {
        const dataUrl = await fetchImageAsDataUrl(u);
        return [u, dataUrl] as const;
      })
    );
    for (const [orig, dataUrl] of resolved) {
      map.set(orig, dataUrl);
    }
  }

  return map;
}

function renderWorkoutHtml(
  workout: WorkoutPlan | undefined,
  gender: "female" | "male",
  library: ExerciseLibraryItem[] | undefined,
  imgMap: Map<string, string>
): string {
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
              .map((ex, idx) => {
                const meta = resolveExerciseVisualMeta(ex, gender, library);
                const resolvedImgs = meta.imageUrls.map(
                  (u) => imgMap.get(u) || u
                );

                const thumbsHtml =
                  resolvedImgs.length > 0
                    ? `<div class="ex-thumbs">
                        ${resolvedImgs
                          .map(
                            (src, fIdx) =>
                              `<img src="${esc(src)}" alt="${esc(ex.name)} ${
                                fIdx + 1
                              }" crossorigin="anonymous" class="ex-thumb" />`
                          )
                          .join("")}
                      </div>`
                    : `<div class="ex-thumb-placeholder">Sin foto</div>`;

                return `
          <tr class="ex-row">
            <td class="num">${idx + 1}</td>
            <td class="ex-img-cell">${thumbsHtml}</td>
            <td>
              <strong>${esc(ex.name)}</strong>
              <div class="ex-badges">
                <span class="tag">${esc(ex.muscle_group)}</span>
                ${
                  meta.equipment
                    ? `<span class="tag-muted">${esc(meta.equipment)}</span>`
                    : ""
                }
              </div>
              ${
                ex.coach_notes
                  ? `<div class="note-coach"><strong>Nota coach:</strong> ${esc(
                      ex.coach_notes
                    )}</div>`
                  : ""
              }
              ${
                meta.instructions
                  ? `<div class="note">${esc(meta.instructions)}</div>`
                  : ""
              }
            </td>
            <td class="mono" style="white-space:nowrap">
              <strong>${esc(ex.sets)} × ${esc(ex.reps)}</strong>
              <div class="note">Desc. ${esc(ex.rest_seconds)}s</div>
              ${
                ex.target_weight_or_rpe
                  ? `<div class="note">${esc(ex.target_weight_or_rpe)}</div>`
                  : ""
              }
            </td>
          </tr>`;
              })
              .join("")
          : `<tr><td colspan="4" class="empty">Sin ejercicios registrados para este día.</td></tr>`;

      return `
        <div class="subcard">
          <div class="subcard-head">
            <div>
              <strong>Día ${day.day_number}: ${esc(day.title)}</strong>
              ${
                day.focus_area
                  ? `<span class="muted"> · ${esc(day.focus_area)}</span>`
                  : ""
              }
            </div>
            <div class="meta-pills">
              ${weekdays ? `<span class="pill">${esc(weekdays)}</span>` : ""}
              ${
                day.estimated_minutes
                  ? `<span class="pill">${day.estimated_minutes} min</span>`
                  : ""
              }
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:26px">#</th>
                <th style="width:128px">Guía Visual</th>
                <th>Ejercicio e Instrucciones</th>
                <th style="width:104px">Prescripción</th>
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
      ${
        workout.description
          ? `<p class="lead">${esc(workout.description)}</p>`
          : ""
      }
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
    .map(
      (g) =>
        `<span class="tag" style="margin-right:4px;margin-bottom:4px">${esc(
          g
        )}</span>`
    )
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
  diet: NutritionPlan | undefined,
  record: CoachStudentRecord | undefined,
  imgMap: Map<string, string>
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
          ${
            m.suggested_hour
              ? `<div class="note">${esc(m.suggested_hour)}</div>`
              : ""
          }
        </td>
        <td>
          ${esc(m.foods_description)}
          ${
            m.exchange_options
              ? `<div class="note">Equivalencias: ${esc(
                  m.exchange_options
                )}</div>`
              : ""
          }
        </td>
        <td class="mono" style="white-space:nowrap">
          ${
            m.calories !== undefined && m.calories !== null
              ? `${m.calories} kcal`
              : "—"
          }
          ${
            m.protein_g !== undefined && m.protein_g !== null
              ? `<div class="note">P:${m.protein_g}g · C:${
                  m.carbs_g ?? 0
                }g · G:${m.fats_g ?? 0}g</div>`
              : ""
          }
        </td>
      </tr>`
    )
    .join("");

  const resolvedDietImg = diet.image_url
    ? imgMap.get(diet.image_url) || diet.image_url
    : null;

  const imageBlock = resolvedDietImg
    ? `<div class="diet-image-wrap">
        <img src="${esc(resolvedDietImg)}" alt="${esc(
        diet.title
      )}" crossorigin="anonymous" />
      </div>`
    : "";

  return `
    <section class="section">
      <h2 class="section-title">Plan Nutricional · ${esc(diet.title)}</h2>
      ${allergyBanner}
      ${diet.notes ? `<p class="lead">${esc(diet.notes)}</p>` : ""}
      ${imageBlock}
      <div class="kpi-grid kpi-5">
        <div class="kpi"><span>Calorías</span><strong>${
          diet.daily_calories
        } kcal</strong></div>
        <div class="kpi"><span>Proteína</span><strong>${
          diet.protein_g
        } g</strong></div>
        <div class="kpi"><span>Carbohidratos</span><strong>${
          diet.carbs_g
        } g</strong></div>
        <div class="kpi"><span>Grasas</span><strong>${
          diet.fats_g
        } g</strong></div>
        <div class="kpi"><span>Hidratación</span><strong>${
          diet.water_liters
        } L</strong></div>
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

function renderWeightTrendSvg(
  chronological: BodyAssessment[],
  accentColor: string
): string {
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

  const polyline = points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const dots = points
    .map(
      (p) => `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(
        1
      )}" r="4" fill="${esc(accentColor)}" stroke="#ffffff" stroke-width="1.5" />
      <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(
        1
      )}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${
        p.weight
      }kg</text>
      <text x="${p.x.toFixed(1)}" y="${
        height - 4
      }" text-anchor="middle" font-size="8.5" fill="#64748b">${esc(
        p.date.slice(5)
      )}</text>`
    )
    .join("");

  return `
    <div class="chart-box">
      <div class="chart-title">Evolución visual de peso corporal (kg)</div>
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="140" xmlns="http://www.w3.org/2000/svg">
        <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${
    height - padY
  }" stroke="#e2e8f0" stroke-width="1" />
        <polyline fill="none" stroke="${esc(
          accentColor
        )}" stroke-width="2.5" points="${polyline}" />
        ${dots}
      </svg>
    </div>`;
}

function renderProgressHtml(
  assessments: BodyAssessment[],
  accentColor: string
): string {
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
      ? Number(
          (latest.weight_kg / Math.pow(latest.height_cm / 100, 2)).toFixed(1)
        )
      : undefined;

  const perimeters: Array<{ label: string; init?: number; curr?: number }> = [
    { label: "Pecho / Tórax", init: initial.chest_cm, curr: latest.chest_cm },
    {
      label: "Espalda",
      init: initial.back_width_cm,
      curr: latest.back_width_cm,
    },
    { label: "Cintura", init: initial.waist_cm, curr: latest.waist_cm },
    { label: "Abdomen", init: initial.abdomen_cm, curr: latest.abdomen_cm },
    { label: "Cadera / Glúteo", init: initial.hip_cm, curr: latest.hip_cm },
    {
      label: "Brazo Izq.",
      init: initial.bicep_left_cm,
      curr: latest.bicep_left_cm,
    },
    {
      label: "Brazo Der.",
      init: initial.bicep_right_cm,
      curr: latest.bicep_right_cm,
    },
    {
      label: "Muslo Izq.",
      init: initial.thigh_left_cm,
      curr: latest.thigh_left_cm,
    },
    {
      label: "Muslo Der.",
      init: initial.thigh_right_cm,
      curr: latest.thigh_right_cm,
    },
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
                  sorted.length > 1
                    ? esc(fmtDelta(p.curr, p.init, " cm") || "—")
                    : "Base inicial"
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
      <h2 class="section-title">Progreso Antropométrico (${
        sorted.length
      } evaluación${sorted.length === 1 ? "" : "es"})</h2>
      <div class="kpi-grid kpi-5">
        <div class="kpi">
          <span>Peso actual</span>
          <strong>${fmtNum(latest.weight_kg, " kg")}</strong>
          <small>${
            sorted.length > 1
              ? fmtDelta(latest.weight_kg, initial.weight_kg, " kg")
              : "Base inicial"
          }</small>
        </div>
        <div class="kpi">
          <span>IMC</span>
          <strong>${fmtNum(latestBmi)}</strong>
          <small>${
            latest.height_cm ? `Est. ${latest.height_cm} cm` : "Sin estatura"
          }</small>
        </div>
        <div class="kpi">
          <span>Grasa corporal</span>
          <strong>${fmtNum(latest.body_fat_percentage, "%")}</strong>
          <small>${
            sorted.length > 1
              ? fmtDelta(
                  latest.body_fat_percentage,
                  initial.body_fat_percentage,
                  "%"
                )
              : "Base inicial"
          }</small>
        </div>
        <div class="kpi">
          <span>Masa muscular</span>
          <strong>${fmtNum(latest.muscle_mass_kg, " kg")}</strong>
          <small>${
            sorted.length > 1
              ? fmtDelta(latest.muscle_mass_kg, initial.muscle_mass_kg, " kg")
              : "Base inicial"
          }</small>
        </div>
        <div class="kpi">
          <span>Cintura</span>
          <strong>${fmtNum(latest.waist_cm, " cm")}</strong>
          <small>${
            sorted.length > 1
              ? fmtDelta(latest.waist_cm, initial.waist_cm, " cm")
              : "Base inicial"
          }</small>
        </div>
      </div>
      ${renderWeightTrendSvg(chronological, accentColor)}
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
          <td><strong>${esc(apt.title)}</strong>${
        apt.notes ? `<div class="note">${esc(apt.notes)}</div>` : ""
      }</td>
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

/**
 * Genera e imprime/descarga un reporte PDF profesional con imágenes reales embebidas (Data URLs)
 * y branding dinámico según el plan del Coach (Free / Coach Pro / Estudio Marca Blanca).
 */
export async function exportStudentPdf(
  payload: StudentPdfPayload
): Promise<void> {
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
    exerciseLibrary,
  } = payload;

  // Abrir ventana de impresión sincrónicamente dentro del evento click para evitar bloqueos de popup
  const win = window.open("", "_blank", "width=960,height=820");
  if (win) {
    win.document.open();
    win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8" /><title>Preparando PDF...</title></head><body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#09090b;color:#f4f4f5;display:flex;align-items:center;justify-content:center;min-height:100vh;"><div style="text-align:center;padding:24px;"><div style="font-size:15px;font-weight:700;margin-bottom:8px;">Preparando reporte PDF con imágenes...</div><div style="font-size:12px;color:#a1a1aa;">Incrustando fotografías de ejercicios y dietas para impresión nítida.</div></div></body></html>`);
    win.document.close();
  }

  const caps = getPlanCapabilities(coach.saas_plan_tier);
  const accentColor =
    caps.canWhiteLabelStudio && coach.studio_primary_color
      ? coach.studio_primary_color
      : "#10b981";
  const resolvedLogoUrl = caps.canWhiteLabelStudio
    ? coach.studio_logo_url || coach.avatar_url || ""
    : caps.canBrandPdfReports
    ? coach.avatar_url || ""
    : "";

  const studentGender: "female" | "male" =
    student.gender === "male" ? "male" : "female";

  // Recolectar todas las URLs de imágenes necesarias antes de renderizar el HTML
  const urlsToPreload: string[] = [];
  if (resolvedLogoUrl) urlsToPreload.push(resolvedLogoUrl);
  if ((section === "full" || section === "diet") && diet?.image_url) {
    urlsToPreload.push(diet.image_url);
  }
  if ((section === "full" || section === "workout") && workout) {
    for (const day of workout.days) {
      for (const ex of day.exercises) {
        const meta = resolveExerciseVisualMeta(
          ex,
          studentGender,
          exerciseLibrary
        );
        urlsToPreload.push(...meta.imageUrls);
      }
    }
  }

  const imgMap = await preloadImagesMap(urlsToPreload);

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
    bodySections.push(renderProgressHtml(assessments, accentColor));
  }
  if (section === "full" || section === "workout") {
    bodySections.push(
      renderWorkoutHtml(workout, studentGender, exerciseLibrary, imgMap)
    );
  }
  if (section === "full" || section === "diet") {
    bodySections.push(renderDietHtml(diet, record, imgMap));
  }
  if (section === "full" || section === "appointments") {
    bodySections.push(renderAppointmentsHtml(appointments));
  }

  const brandTitle = caps.canWhiteLabelStudio
    ? coach.studio_name ||
      coach.brand_name ||
      coach.full_name ||
      "Estudio Profesional"
    : caps.canBrandPdfReports
    ? coach.brand_name || coach.full_name || "Coach Profesional"
    : "MiGymBrou";

  const brandEyebrow = caps.canWhiteLabelStudio
    ? `${brandTitle} · Estudio Oficial`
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

  const embeddedLogo = resolvedLogoUrl
    ? imgMap.get(resolvedLogoUrl) || resolvedLogoUrl
    : "";

  const coachLogoHtml = embeddedLogo
    ? `<img src="${esc(embeddedLogo)}" alt="${esc(
        brandTitle
      )}" crossorigin="anonymous" style="width:46px;height:46px;border-radius:10px;object-fit:cover;border:1px solid #cbd5e1;flex-shrink:0;" />`
    : "";

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 11.5px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc { max-width: 840px; margin: 0 auto; padding: 18px; }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2.5px solid ${esc(accentColor)};
      padding-bottom: 14px;
      margin-bottom: 18px;
      gap: 16px;
    }
    .brand-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: ${esc(accentColor)};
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
    .student-card span { display: block; font-size: 9.5px; color: #64748b; text-transform: uppercase; letter-spacing: 0.06em; }
    .student-card strong { display: block; font-size: 12px; color: #0f172a; margin-top: 2px; }
    .section { margin-bottom: 22px; }
    .section-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .section-title {
      font-size: 14px;
      font-weight: 800;
      color: #09090b;
      margin: 0 0 10px;
      padding-left: 10px;
      border-left: 3.5px solid ${esc(accentColor)};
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
    .kpi small { display: block; font-size: 10px; color: ${esc(accentColor)}; font-weight: 600; margin-top: 2px; }
    .clinical-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
    .clinical-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
    .clinical-box span { display: block; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .clinical-box strong { display: block; font-size: 11.5px; color: #0f172a; margin-top: 2px; }
    .note-box { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 9px 11px; font-size: 11px; color: #065f46; }
    .alert-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 9px 11px; font-size: 11px; color: #92400e; margin-bottom: 10px; display: flex; flex-direction: column; gap: 4px; }
    .diet-image-wrap { margin-bottom: 12px; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; max-height: 220px; }
    .diet-image-wrap img { width: 100%; height: 220px; object-fit: cover; display: block; }
    .chart-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; margin-bottom: 12px; }
    .chart-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; margin-bottom: 4px; }
    .sub-heading { font-size: 11px; font-weight: 700; color: #334155; margin: 10px 0 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    .subcard {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
      margin-bottom: 14px;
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
      background: rgba(255,255,255,0.14);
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
      padding: 7px 8px;
      border-bottom: 1px solid #cbd5e1;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    td {
      padding: 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    tr { page-break-inside: avoid; }
    tr:last-child td { border-bottom: none; }
    .ex-img-cell { width: 128px; }
    .ex-thumbs { display: flex; gap: 4px; align-items: center; }
    .ex-thumb {
      width: 58px;
      height: 46px;
      object-fit: cover;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #0f172a;
      display: block;
    }
    .ex-thumb-placeholder {
      width: 116px;
      height: 46px;
      border-radius: 6px;
      border: 1px dashed #cbd5e1;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 9px;
      color: #94a3b8;
      background: #f8fafc;
    }
    .ex-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
    .num { color: #64748b; font-weight: 700; text-align: center; }
    .mono { font-variant-numeric: tabular-nums; }
    .note { color: #64748b; font-size: 9.5px; margin-top: 3px; line-height: 1.35; }
    .note-coach { color: #065f46; background: #ecfdf5; border-radius: 5px; padding: 3px 6px; font-size: 9.5px; margin-top: 4px; }
    .tag {
      display: inline-block;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 600;
    }
    .tag-muted {
      display: inline-block;
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #cbd5e1;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 600;
    }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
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
      background: ${esc(accentColor)};
      color: #ffffff;
      border: none;
      border-radius: 999px;
      padding: 8px 18px;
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
          <p class="brand-sub">Coach: ${esc(coach.full_name)}${
            coach.specialty ? ` · ${esc(coach.specialty)}` : ""
          }</p>
        </div>
      </div>
      <div class="doc-meta">
        <strong>${esc(rightBrandLabel)}</strong>
        <span>Emitido el ${esc(generatedAt)}</span>
      </div>
    </header>

    <div class="student-card">
      <div><span>Alumno</span><strong>${esc(student.invited_name)}</strong></div>
      <div><span>Objetivo</span><strong>${esc(
        student.fitness_goal || "General"
      )}</strong></div>
      <div><span>Plan</span><strong>${esc(
        student.subscription_plan_name
      )}</strong></div>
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
      function waitForAllImages() {
        var imgs = Array.prototype.slice.call(document.images || []);
        var promises = imgs.map(function(img) {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(function() {}) : Promise.resolve();
          }
          return new Promise(function(resolve) {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          });
        });
        return Promise.all(promises);
      }

      window.addEventListener('load', function() {
        var done = false;
        function doPrint() {
          if (done) return;
          done = true;
          setTimeout(function() { window.print(); }, 200);
        }
        waitForAllImages().then(doPrint);
        setTimeout(doPrint, 4500);
      });
    })();
  </script>
</body>
</html>`;

  if (!win) {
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

const PUBLIC_APP_FALLBACK = "https://migymbrou.com";

export function resolveShareBaseUrl(): string {
  const envUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (
    envUrl &&
    envUrl.startsWith("http") &&
    !envUrl.includes("localhost") &&
    !envUrl.includes("127.0.0.1")
  ) {
    return envUrl;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    const origin = window.location.origin.replace(/\/+$/, "");
    if (!origin.includes("localhost") && !origin.includes("127.0.0.1")) {
      return origin;
    }
    return origin;
  }
  return PUBLIC_APP_FALLBACK;
}

export function buildPublicRoutineUrl(workoutId: string): string {
  return `${resolveShareBaseUrl()}/r/${encodeURIComponent(workoutId)}`;
}

export function buildAppAccessUrl(section: PdfExportSection = "workout"): string {
  const base = resolveShareBaseUrl();
  if (section === "workout") return `${base}/student/workouts`;
  if (section === "diet") return `${base}/student/diet`;
  if (section === "progress") return `${base}/student/progress`;
  if (section === "appointments") return `${base}/student/appointments`;
  return `${base}/student`;
}

function formatIsoShortEs(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

export function buildFriendlyShareSummary(payload: StudentPdfPayload): string {
  const { section, coach, student, workout, diet, assessments, appointments } =
    payload;
  const caps = getPlanCapabilities(coach.saas_plan_tier);
  const senderBrand = caps.canWhiteLabelStudio
    ? coach.studio_name || coach.brand_name || coach.full_name
    : coach.brand_name || "MiGymBrou";

  const firstName = student.invited_name?.trim().split(" ")[0] || "Atleta";
  const divider = "━━━━━━━━━━━━━━━━━━";

  const headerTitle =
    section === "workout"
      ? "PLAN DE ENTRENAMIENTO"
      : section === "diet"
      ? "PLAN NUTRICIONAL"
      : section === "progress"
      ? "REPORTE DE PROGRESO"
      : section === "appointments"
      ? "AGENDA DE CITAS"
      : "RESUMEN DE ENTRENAMIENTO";

  const lines: string[] = [
    `*${headerTitle} · ${senderBrand}*`,
    divider,
    `Hola *${firstName}*, aquí tienes tu plan actualizado y listo para entrenar:`,
    "",
  ];

  const latest = [...assessments].sort((a, b) =>
    b.assessment_date.localeCompare(a.assessment_date)
  )[0];
  if (latest && (section === "full" || section === "progress")) {
    lines.push("*PROGRESO ANTROPOMÉTRICO*");
    const metrics = [
      `Peso: *${latest.weight_kg} kg*`,
      latest.body_fat_percentage !== undefined &&
      latest.body_fat_percentage !== null
        ? `Grasa: *${latest.body_fat_percentage}%*`
        : null,
      latest.muscle_mass_kg !== undefined && latest.muscle_mass_kg !== null
        ? `Músculo: *${latest.muscle_mass_kg} kg*`
        : null,
    ]
      .filter(Boolean)
      .join("  |  ");
    lines.push(`• Fecha: ${latest.assessment_date}`);
    lines.push(`• ${metrics}`);
    lines.push("");
  }

  if (workout && (section === "full" || section === "workout")) {
    const totalExercises = workout.days.reduce(
      (sum, d) => sum + d.exercises.length,
      0
    );
    const levelLabel =
      workout.level.charAt(0).toUpperCase() + workout.level.slice(1);

    lines.push(`*Rutina:* ${workout.title}`);
    lines.push(
      `*Nivel:* ${levelLabel}  |  *Sesiones:* ${workout.days.length} día(s)  |  *Ejercicios:* ${totalExercises}`
    );
    if (workout.start_date || workout.end_date) {
      const rangeStr =
        workout.start_date && workout.end_date
          ? `${formatIsoShortEs(workout.start_date)} al ${formatIsoShortEs(
              workout.end_date
            )}`
          : workout.start_date
          ? `Desde ${formatIsoShortEs(workout.start_date)}`
          : `Hasta ${formatIsoShortEs(workout.end_date)}`;
      lines.push(`*Vigencia:* ${rangeStr}`);
    }
    if (workout.description) {
      lines.push(`_${workout.description}_`);
    }
    lines.push("");

    workout.days.forEach((d) => {
      const weekdays = (d.assigned_weekdays || [])
        .map((wd) => WEEKDAY_NAMES[wd] || "")
        .filter(Boolean)
        .join(", ");
      const daySubtitleParts = [
        weekdays || null,
        d.estimated_minutes ? `~${d.estimated_minutes} min` : null,
      ].filter(Boolean);

      lines.push(`*DÍA ${d.day_number} · ${d.title}*`);
      if (daySubtitleParts.length > 0) {
        lines.push(`_(${daySubtitleParts.join(" · ")})_`);
      }

      d.exercises.forEach((e, idx) => {
        const specs = [
          `${e.sets} × ${e.reps}`,
          e.rest_seconds ? `Desc. ${e.rest_seconds}s` : null,
          e.target_weight_or_rpe ? e.target_weight_or_rpe : null,
        ]
          .filter(Boolean)
          .join("  |  ");

        lines.push(`  ${idx + 1}. *${e.name}*`);
        lines.push(`      ${specs}`);
        if (e.coach_notes) {
          lines.push(`      _Nota: ${e.coach_notes}_`);
        }
      });

      lines.push("");
    });
  }

  if (diet && (section === "full" || section === "diet")) {
    lines.push(`*PLAN NUTRICIONAL · ${diet.title}*`);
    lines.push(
      `• *${diet.daily_calories} kcal*  |  P: ${diet.protein_g}g  |  C: ${diet.carbs_g}g  |  G: ${diet.fats_g}g`
    );
    lines.push(`• Hidratación recomendada: *${diet.water_liters} L / día*`);
    if (diet.meals.length > 0) {
      diet.meals.forEach((m) => {
        lines.push(
          `  • *${m.meal_time}${
            m.suggested_hour ? ` (${m.suggested_hour})` : ""
          }:* ${m.foods_description}`
        );
      });
    }
    lines.push("");
  }

  const nextApt = appointments
    .filter((a) => a.status === "scheduled")
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
  if (nextApt && (section === "full" || section === "appointments")) {
    lines.push("*PRÓXIMA CITA*");
    lines.push(
      `• ${nextApt.title} — ${new Date(nextApt.scheduled_at).toLocaleString(
        "es-MX",
        { dateStyle: "medium", timeStyle: "short" }
      )} (${nextApt.location_or_link})`
    );
    lines.push("");
  }

  lines.push(divider);

  // Enlace público visual (sin necesidad de registrarse)
  if (workout?.id) {
    lines.push("*Ver rutina visual con fotos (sin registro):*");
    lines.push(buildPublicRoutineUrl(workout.id));
    lines.push("");
  }

  // Enlace directo a la App del Alumno
  lines.push("*Abrir en tu App MiGymBrou (guardar pesos y progreso):*");
  lines.push(buildAppAccessUrl(section));
  lines.push("");

  lines.push(
    caps.canWhiteLabelStudio
      ? `— *${coach.full_name}* · ${senderBrand}`
      : `— *${coach.full_name}* · ${senderBrand} | MiGymBrou`
  );

  return lines.join("\n");
}

/**
 * Construye el enlace directo de WhatsApp pre-llenado con el teléfono del destinatario (si existe).
 */
export function buildWhatsAppShareUrl(
  text: string,
  rawPhone?: string | null
): string {
  const digits = (rawPhone || "").replace(/\D/g, "");
  // Normalizar teléfonos mexicanos de 10 dígitos agregando prefijo 52
  const normalizedPhone =
    digits.length === 10 ? `52${digits}` : digits.length >= 11 ? digits : "";
  const base = normalizedPhone
    ? `https://wa.me/${normalizedPhone}`
    : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
