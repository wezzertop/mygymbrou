import { ExerciseLibraryItem, MuscleGroup } from "@/types/database";

const STOP_WORDS = new Set([
  "de",
  "del",
  "la",
  "el",
  "las",
  "los",
  "con",
  "en",
  "a",
  "al",
  "para",
  "por",
  "un",
  "una",
  "unos",
  "unas",
  "y",
  "e",
  "o",
  "u",
  "the",
  "with",
  "on",
  "of",
  "to",
  "in",
  "for",
  "and",
  "or",
]);

/**
 * Normaliza texto eliminando tildes/acentos, signos y mayúsculas.
 */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Stemming ligero bilingüe (español/inglés) para tolerar singular/plural
 * sin distorsionar palabras cortas como "t" (Remo T) o "v" (Jalon V).
 */
export function stemFitnessToken(token: string): string {
  const t = token.trim().toLowerCase();
  if (t.length <= 2) return t;

  // Irregulares comunes de gimnasio
  if (t === "calves") return "calf";
  if (t === "flyes" || t === "flies") return "fly";
  if (t === "presses") return "press";
  if (t === "crunches") return "crunch";
  if (t === "biceps" || t === "bicep") return "bicep";
  if (t === "triceps" || t === "tricep") return "tricep";
  if (t === "abs" || t === "abdominals" || t === "abdominales") return "abdomen";
  if (t === "lats") return "lat";
  if (t === "delts" || t === "deltoides") return "delt";
  if (t === "quads" || t === "cuadriceps") return "cuadricep";
  if (t === "glutes" || t === "gluteos" || t === "gluteo") return "gluteo";
  if (t === "jalones") return "jalon";
  if (t === "extensiones") return "extension";
  if (t === "elevaciones") return "elevacion";
  if (t === "flexiones") return "flexion";
  if (t === "contracciones") return "contraccion";
  if (t === "abducciones") return "abduccion";
  if (t === "aducciones") return "aduccion";
  if (t === "manos") return "mano";

  if (t.length > 4 && t.endsWith("es")) {
    // Evitar recortar palabras como "press", "series", "raises" -> "rais"
    if (
      t.endsWith("iones") ||
      t.endsWith("ores") ||
      t.endsWith("ales") ||
      t.endsWith("ones") ||
      t.endsWith("ares")
    ) {
      return t.slice(0, -2);
    }
    if (t.endsWith("s")) return t.slice(0, -1);
  }

  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) {
    return t.slice(0, -1);
  }

  return t;
}

export function tokenizeNormalized(text: string): string[] {
  const norm = normalizeSearchText(text);
  if (!norm) return [];
  const rawTokens = norm.split(" ").filter(Boolean);
  const meaningful = rawTokens.filter((tok) => !STOP_WORDS.has(tok));
  const list = meaningful.length > 0 ? meaningful : rawTokens;
  return list.map(stemFitnessToken);
}

/**
 * Mapa interno de equivalencias de gimnasio (ES <-> EN y jerga común de gym).
 * NUNCA se renderiza en las tarjetas visuales; solo alimenta el índice interno
 * y la expansión de búsqueda para devolver el ejercicio exacto de inmediato.
 */
interface GymAliasRule {
  /** Patrones que deben coincidir contra el texto base (nombre EN/ES, músculo, equipo) */
  matchAll: RegExp[];
  /** Términos coloquiales/técnicos de gimnasio que deben encontrar este ejercicio */
  aliases: string[];
}

const GYM_ALIAS_RULES: GymAliasRule[] = [
  // PECHO
  {
    matchAll: [/\bbench press\b/i],
    aliases: [
      "press horizontal",
      "press plano",
      "press de banca",
      "banca plana",
      "pecho plano",
      "pecho horizontal",
    ],
  },
  {
    matchAll: [/\bincline\b/i, /\bpress\b/i],
    aliases: [
      "press inclinado",
      "pecho inclinado",
      "banca inclinada",
      "press superior",
    ],
  },
  {
    matchAll: [/\bdecline\b/i, /\bpress\b/i],
    aliases: ["press declinado", "pecho declinado", "banca declinada"],
  },
  {
    matchAll: [/\bfly|butterfly|pec deck|crossover\b/i],
    aliases: [
      "aperturas",
      "cristos",
      "mariposa",
      "pec deck",
      "contractor de pecho",
      "cruce de poleas",
      "cruces",
    ],
  },
  {
    matchAll: [/\bpush[\s-]?up/i],
    aliases: ["lagartijas", "flexiones", "pechadas", "planchas pecho"],
  },
  {
    matchAll: [/\bdip/i],
    aliases: ["fondos", "paralelas", "fondos en paralelas"],
  },

  // HOMBRO (incluye Pájaros / Posterior)
  {
    matchAll: [
      /\brear delt|reverse fly|bent over.*lateral|rear lateral|reverse machine fly|face pull\b/i,
    ],
    aliases: [
      "pajaros",
      "pajaro",
      "vuelos posteriores",
      "posterior de hombro",
      "elevacion posterior",
      "deltoide posterior",
      "hombro posterior",
      "cristos invertidos",
    ],
  },
  {
    matchAll: [/\blateral raise\b/i],
    aliases: [
      "laterales",
      "vuelos laterales",
      "elevaciones laterales",
      "hombro lateral",
    ],
  },
  {
    matchAll: [/\bfront.*raise\b/i],
    aliases: ["frontales", "elevaciones frontales", "hombro frontal"],
  },
  {
    matchAll: [/\bshoulder press|overhead press|military press|arnold\b/i],
    aliases: [
      "press militar",
      "press de hombro",
      "press hombro",
      "hombro sentado",
      "press arnold",
    ],
  },
  {
    matchAll: [/\bupright row\b/i],
    aliases: ["remo al menton", "remo al cuello", "trapecio barra"],
  },
  {
    matchAll: [/\bshrug\b/i],
    aliases: ["encogimientos", "trapecio", "encogimiento de hombros"],
  },

  // TRÍCEPS (incluye Copa a dos manos)
  {
    matchAll: [
      /\b(overhead.*tricep|triceps? press|dumbbell.*tricep.*extension|standing.*tricep.*extension|seated.*tricep)\b/i,
    ],
    aliases: [
      "copa",
      "copa a dos manos",
      "copa dos manos",
      "copa triceps",
      "copa con mancuerna",
      "extension triceps mancuerna",
      "trasnuca triceps",
      "extension sobre cabeza",
    ],
  },
  {
    matchAll: [/\bskullcrusher|skull crusher|lying triceps\b/i],
    aliases: [
      "press frances",
      "rompecraneos",
      "rompe craneos",
      "frances acostado",
      "triceps acostado",
    ],
  },
  {
    matchAll: [/\bpushdown|tricep.*cable\b/i],
    aliases: [
      "jalon triceps",
      "extension polea triceps",
      "cuerda triceps",
      "triceps en polea",
      "polea alta triceps",
    ],
  },
  {
    matchAll: [/\btricep.*kickback\b/i],
    aliases: ["patada de triceps", "patada triceps", "patada de mula triceps"],
  },

  // BÍCEPS (incluye Predicador / Banco Scott)
  {
    matchAll: [/\bpreacher\b/i],
    aliases: [
      "predicador",
      "banco scott",
      "scott",
      "curl predicador",
      "curl en banco scott",
      "biceps predicador",
    ],
  },
  {
    matchAll: [/\bhammer\b/i, /\bcurl\b/i],
    aliases: ["martillo", "curl martillo", "biceps martillo"],
  },
  {
    matchAll: [/\bconcentration\b/i],
    aliases: ["concentrado", "curl concentrado", "biceps concentrado"],
  },
  {
    matchAll: [/\bspider\b/i],
    aliases: ["arana", "curl arana", "spider curl"],
  },
  {
    matchAll: [/\bbicep|curl\b/i, /\bdumbbell\b/i],
    aliases: ["curl mancuerna", "biceps mancuerna", "curl alterno"],
  },
  {
    matchAll: [/\bez[- ]?bar|barbell\b/i, /\bcurl\b/i],
    aliases: ["curl barra", "curl barra z", "biceps barra"],
  },

  // ESPALDA (incluye Jalón abierto/cerrado, Remo con mancuerna, Remo T)
  {
    matchAll: [/\bwide[- ]?grip.*pulldown\b/i],
    aliases: [
      "jalon abierto",
      "jalon al pecho abierto",
      "jalon al pecho",
      "polea espalda abierto",
      "espalda abierto",
    ],
  },
  {
    matchAll: [/\b(close[- ]?grip|v-bar|underhand).*pulldown\b/i],
    aliases: [
      "jalon cerrado",
      "jalon al pecho cerrado",
      "jalon triangulo",
      "jalon supino",
      "jalon v",
      "jalon al pecho",
    ],
  },
  {
    matchAll: [/\bpulldown\b/i],
    aliases: ["jalon al pecho", "jalon", "polea al pecho", "dorsal en polea"],
  },
  {
    matchAll: [/\b(one-arm dumbbell row|dumbbell row|two-dumbbell row)\b/i],
    aliases: [
      "remo con mancuerna",
      "remo mancuerna",
      "remo a una mano",
      "remo unilateral",
      "serrucho",
      "remo serrucho",
    ],
  },
  {
    matchAll: [/\b(t-bar|long bar row|leverage iso row)\b/i],
    aliases: [
      "remo t",
      "remo en t",
      "remo barra t",
      "barra t",
      "remo maquina t",
      "remo en maquina t",
      "t bar",
    ],
  },
  {
    matchAll: [/\bseated cable row|cable row\b/i],
    aliases: [
      "remo sentado",
      "remo en polea",
      "remo bajo",
      "remo gironda",
      "remo cerrado polea",
    ],
  },
  {
    matchAll: [/\bbent over barbell row|barbell row\b/i],
    aliases: ["remo con barra", "remo barra", "remo inclinado", "remo pendlay"],
  },
  {
    matchAll: [/\bpull[- ]?up|chin[- ]?up\b/i],
    aliases: ["dominadas", "dominada", "barra fija", "dominada supina"],
  },
  {
    matchAll: [/\bhyperextension|back extension\b/i],
    aliases: ["hiperextensiones", "espalda baja", "lumbar", "banco romano"],
  },

  // PIERNA Y PANTORRILLA (incluye Costurera)
  {
    matchAll: [/\bseated calf\b/i],
    aliases: [
      "costurera",
      "costureras",
      "pantorrilla sentado",
      "gemelo sentado",
      "gemelos sentado",
      "elevacion de talon sentado",
      "soleo",
    ],
  },
  {
    matchAll: [/\bcalf\b/i],
    aliases: [
      "pantorrilla",
      "gemelo",
      "gemelos",
      "elevacion de talones",
      "chamorro",
    ],
  },
  {
    matchAll: [/\bsplit squat\b/i],
    aliases: ["bulgara", "sentadilla bulgara", "bulgaras", "sentadilla dividida"],
  },
  {
    matchAll: [/\bhack squat\b/i],
    aliases: ["hack", "hacka", "sentadilla hack"],
  },
  {
    matchAll: [/\bgoblet\b/i],
    aliases: ["sentadilla copa", "goblet", "sentadilla mancuerna"],
  },
  {
    matchAll: [/\bsquat\b/i],
    aliases: ["sentadilla", "sentadilla libre", "cuadriceps"],
  },
  {
    matchAll: [/\bleg press\b/i],
    aliases: ["prensa", "prensa 45", "prensa de pierna", "prensa pierna"],
  },
  {
    matchAll: [/\bleg extension\b/i],
    aliases: [
      "extensiones",
      "extension de cuadriceps",
      "silla cuadriceps",
      "cuadriceps maquina",
    ],
  },
  {
    matchAll: [/\blying leg curl\b/i],
    aliases: [
      "femoral acostado",
      "curl femoral acostado",
      "camilla femoral",
      "isquios acostado",
    ],
  },
  {
    matchAll: [/\bseated leg curl\b/i],
    aliases: ["femoral sentado", "curl femoral sentado", "isquios sentado"],
  },
  {
    matchAll: [/\bleg curl\b/i],
    aliases: ["femoral", "curl femoral", "isquiotibiales", "isquios"],
  },
  {
    matchAll: [/\bromanian deadlift|stiff-legged\b/i],
    aliases: [
      "peso muerto rumano",
      "rumano",
      "rdl",
      "peso muerto piernas rigidas",
      "femoral barra",
    ],
  },
  {
    matchAll: [/\bdeadlift\b/i],
    aliases: ["peso muerto", "peso muerto convencional", "peso muerto sumo"],
  },
  {
    matchAll: [/\bhip thrust|glute bridge\b/i],
    aliases: [
      "hip thrust",
      "empuje de cadera",
      "puente de gluteo",
      "puente gluteo",
      "gluteo barra",
    ],
  },
  {
    matchAll: [/\bglute kickback|cable.*kickback|donkey\b/i],
    aliases: ["patada gluteo", "patada de burro", "patada en polea"],
  },
  {
    matchAll: [/\blunge\b/i],
    aliases: ["desplantes", "zancadas", "tijeras", "estocadas"],
  },
  {
    matchAll: [/\babductor\b/i],
    aliases: ["abductores", "abduccion", "maquina abductora", "gluteo medio"],
  },
  {
    matchAll: [/\badductor\b/i],
    aliases: ["aductores", "aduccion", "maquina aductora", "entrepierna"],
  },

  // ABDOMEN Y CARDIO
  {
    matchAll: [/\bplank\b/i],
    aliases: ["plancha", "plancha abdominal", "isometrico abdomen", "core"],
  },
  {
    matchAll: [/\bcrunch|sit-up\b/i],
    aliases: ["crunch", "abdominales", "abdomen", "encogimientos abdominales"],
  },
  {
    matchAll: [/\bleg raise|knee raise\b/i],
    aliases: [
      "elevacion de piernas",
      "piernas colgado",
      "abdomen inferior",
      "silla romana",
    ],
  },
  {
    matchAll: [/\bab roller\b/i],
    aliases: ["rueda abdominal", "rueda abdomen", "ab wheel"],
  },
];

/**
 * Mapa de expansión de consulta: si el usuario teclea un término coloquial
 * o abreviado del gym, generamos consultas equivalentes internas (ES + EN)
 * para encontrar el ejercicio incluso si el catálogo tiene nombre técnico.
 */
const QUERY_SYNONYM_GROUPS: Array<{ triggers: string[]; expansions: string[] }> = [
  {
    triggers: ["press horizontal", "press plano", "banca plana", "pecho plano"],
    expansions: ["bench press", "press de banca"],
  },
  {
    triggers: ["pajaro", "pajaros", "posterior hombro", "hombro posterior", "elevacion posterior"],
    expansions: ["rear delt", "reverse fly", "bent over lateral raise", "rear lateral"],
  },
  {
    triggers: ["copa", "copa dos mano", "copa a dos mano", "copa tricep", "copa mancuerna"],
    expansions: [
      "triceps press",
      "dumbbell triceps extension",
      "overhead triceps",
      "seated triceps press",
    ],
  },
  {
    triggers: ["predicador", "scott", "banco scott"],
    expansions: ["preacher curl", "preacher"],
  },
  {
    triggers: ["costurera", "pantorrilla sentado", "gemelo sentado"],
    expansions: ["seated calf raise", "seated calf"],
  },
  {
    triggers: ["jalon abierto", "jalon pecho abierto"],
    expansions: ["wide grip lat pulldown", "wide-grip lat pulldown"],
  },
  {
    triggers: ["jalon cerrado", "jalon triangulo", "jalon v"],
    expansions: ["close grip front lat pulldown", "v bar pulldown", "underhand cable pulldown"],
  },
  {
    triggers: ["jalon", "jalon pecho", "jalon al pecho"],
    expansions: ["lat pulldown", "pulldown"],
  },
  {
    triggers: ["remo mancuerna", "remo una mano", "serrucho"],
    expansions: ["one arm dumbbell row", "dumbbell row", "bent over two dumbbell row"],
  },
  {
    triggers: ["remo t", "barra t", "remo maquina t", "remo en t"],
    expansions: ["t bar row", "lying t bar row", "long bar row"],
  },
  {
    triggers: ["remo polea", "remo sentado", "remo gironda"],
    expansions: ["seated cable row", "cable row"],
  },
  {
    triggers: ["press frances", "rompecraneo", "rompe craneo"],
    expansions: ["skullcrusher", "lying triceps press"],
  },
  {
    triggers: ["cristo", "mariposa", "pec deck", "apertura"],
    expansions: ["fly", "butterfly", "cable crossover"],
  },
  {
    triggers: ["lagartija", "flexion pecho", "pechada"],
    expansions: ["pushup", "push up"],
  },
  {
    triggers: ["fondo", "paralela"],
    expansions: ["dip", "dips"],
  },
  {
    triggers: ["bulgara", "sentadilla bulgara"],
    expansions: ["split squat"],
  },
  {
    triggers: ["desplante", "zancada", "tijera", "estocada"],
    expansions: ["lunge"],
  },
  {
    triggers: ["prensa", "prensa pierna", "prensa 45"],
    expansions: ["leg press"],
  },
  {
    triggers: ["femoral", "isquio", "isquiotibial"],
    expansions: ["leg curl", "hamstring"],
  },
  {
    triggers: ["cuadricep maquina", "silla cuadricep", "extension cuadricep"],
    expansions: ["leg extension"],
  },
  {
    triggers: ["rumano", "rdl", "peso muerto rumano"],
    expansions: ["romanian deadlift", "stiff legged"],
  },
  {
    triggers: ["pantorrilla", "gemelo", "chamorro"],
    expansions: ["calf raise", "calf"],
  },
  {
    triggers: ["dominada", "barra fija"],
    expansions: ["pullup", "chin up"],
  },
  {
    triggers: ["martillo"],
    expansions: ["hammer curl"],
  },
  {
    triggers: ["militar", "press militar"],
    expansions: ["shoulder press", "overhead press", "military press"],
  },
  {
    triggers: ["lateral", "vuelo lateral"],
    expansions: ["side lateral raise", "lateral raise"],
  },
  {
    triggers: ["mancuerna"],
    expansions: ["dumbbell"],
  },
  {
    triggers: ["barra"],
    expansions: ["barbell"],
  },
  {
    triggers: ["polea"],
    expansions: ["cable"],
  },
  {
    triggers: ["maquina"],
    expansions: ["machine", "leverage"],
  },
  {
    triggers: ["pecho"],
    expansions: ["chest", "pectoral"],
  },
  {
    triggers: ["espalda"],
    expansions: ["back", "lat"],
  },
  {
    triggers: ["hombro"],
    expansions: ["shoulder", "delt"],
  },
  {
    triggers: ["pierna"],
    expansions: ["leg", "quad", "squat"],
  },
  {
    triggers: ["abdomen", "abdominal"],
    expansions: ["abs", "crunch", "plank"],
  },
];

/**
 * Construye los aliases internos (invisibles en la UI) para un ejercicio.
 */
export function buildInternalGymAliases(raw: {
  name: string;
  translatedName: string;
  id?: string;
  equipment?: string | null;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  category?: string;
}): string[] {
  const baseText = [
    raw.name,
    raw.translatedName,
    raw.id?.replace(/_/g, " ") || "",
    raw.equipment || "",
    ...(raw.primaryMuscles || []),
    ...(raw.secondaryMuscles || []),
    raw.category || "",
  ].join(" ");

  const aliases = new Set<string>([
    raw.name.toLowerCase(),
    raw.translatedName.toLowerCase(),
  ]);

  if (raw.id) aliases.add(raw.id.toLowerCase().replace(/_/g, " "));
  if (raw.equipment) aliases.add(raw.equipment.toLowerCase());
  if (raw.category) aliases.add(raw.category.toLowerCase());
  for (const m of raw.primaryMuscles || []) aliases.add(m.toLowerCase());
  for (const m of raw.secondaryMuscles || []) aliases.add(m.toLowerCase());

  for (const rule of GYM_ALIAS_RULES) {
    if (rule.matchAll.every((re) => re.test(baseText))) {
      for (const alias of rule.aliases) {
        aliases.add(alias);
      }
    }
  }

  return Array.from(aliases).filter(Boolean);
}

interface IndexedExercise {
  item: ExerciseLibraryItem;
  normalizedName: string;
  stemmedNameTokens: string[];
  normalizedAliases: string[];
  stemmedHaystackTokens: Set<string>;
  normalizedHaystack: string;
}

const indexCache = new WeakMap<ExerciseLibraryItem, IndexedExercise>();

function getIndexedExercise(ex: ExerciseLibraryItem): IndexedExercise {
  const cached = indexCache.get(ex);
  if (cached) return cached;

  const normalizedName = normalizeSearchText(ex.name);
  const stemmedNameTokens = tokenizeNormalized(ex.name);
  const normalizedAliases = (ex.search_aliases || []).map((a) =>
    normalizeSearchText(a)
  );
  const fullText = [
    ex.name,
    ex.muscle_group,
    ex.equipment,
    ...(ex.primary_muscles || []),
    ...(ex.secondary_muscles || []),
    ...(ex.search_aliases || []),
  ].join(" ");

  const normalizedHaystack = normalizeSearchText(fullText);
  const stemmedHaystackTokens = new Set(tokenizeNormalized(fullText));

  const indexed: IndexedExercise = {
    item: ex,
    normalizedName,
    stemmedNameTokens,
    normalizedAliases,
    stemmedHaystackTokens,
    normalizedHaystack,
  };
  indexCache.set(ex, indexed);
  return indexed;
}

function tokenMatchesHaystack(
  token: string,
  indexed: IndexedExercise
): boolean {
  if (indexed.stemmedHaystackTokens.has(token)) return true;
  // Prefijo tolerante para búsquedas parciales mientras el usuario escribe (ej. "predic", "mancuer", "inclin")
  if (token.length >= 3) {
    for (const hTok of indexed.stemmedHaystackTokens) {
      if (hTok.startsWith(token)) return true;
    }
  }
  return false;
}

/**
 * Puntúa qué tan bien coincide un ejercicio con la consulta del usuario.
 * Devuelve 0 si no coincide; mayor puntaje = aparece más arriba.
 */
export function scoreExerciseMatch(
  ex: ExerciseLibraryItem,
  rawQuery: string
): number {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return 1;

  const indexed = getIndexedExercise(ex);
  const queryTokens = tokenizeNormalized(rawQuery);
  if (queryTokens.length === 0) return 1;

  const stemmedQueryStr = queryTokens.join(" ");

  let bestScore = 0;

  // 1. Coincidencia directa por todos los tokens (sin importar orden, tildes ni plural)
  const allDirectMatch = queryTokens.every((t) =>
    tokenMatchesHaystack(t, indexed)
  );

  if (allDirectMatch) {
    bestScore = 50;
    if (indexed.normalizedName === normQuery) bestScore += 120;
    else if (indexed.normalizedName.startsWith(normQuery)) bestScore += 80;
    else if (indexed.normalizedName.includes(normQuery)) bestScore += 60;

    // Bonus si coincide exactamente con un alias de gimnasio
    for (const alias of indexed.normalizedAliases) {
      const stemmedAlias = tokenizeNormalized(alias).join(" ");
      if (alias === normQuery || stemmedAlias === stemmedQueryStr) {
        bestScore += 110;
        break;
      } else if (alias.includes(normQuery) || stemmedAlias.includes(stemmedQueryStr)) {
        bestScore += 45;
        break;
      }
    }

    // Bonus por tokens presentes directamente en el nombre
    const nameHits = queryTokens.filter((t) =>
      indexed.stemmedNameTokens.some((nt) => nt === t || (t.length >= 3 && nt.startsWith(t)))
    ).length;
    bestScore += nameHits * 15;
  }

  // 2. Expansión semántica por sinónimos de gimnasio (ej. "pajaros", "costurera", "copa triceps")
  if (bestScore === 0) {
    for (const group of QUERY_SYNONYM_GROUPS) {
      const matchedTrigger = group.triggers.find((trig) => {
        const trigTokens = tokenizeNormalized(trig);
        return (
          trigTokens.length > 0 &&
          trigTokens.every((tt) =>
            queryTokens.some((qt) => qt === tt || (qt.length >= 3 && tt.startsWith(qt)))
          )
        );
      });

      if (!matchedTrigger) continue;

      const trigTokenSet = new Set(tokenizeNormalized(matchedTrigger));
      const remainingTokens = queryTokens.filter(
        (qt) =>
          !Array.from(trigTokenSet).some(
            (tt) => qt === tt || (qt.length >= 3 && tt.startsWith(qt))
          )
      );

      for (const expansion of group.expansions) {
        const expTokens = tokenizeNormalized(expansion);
        const expMatches = expTokens.every((et) =>
          tokenMatchesHaystack(et, indexed)
        );
        if (!expMatches) continue;

        const remainingMatches = remainingTokens.every((rt) =>
          tokenMatchesHaystack(rt, indexed)
        );
        if (remainingMatches) {
          bestScore = Math.max(bestScore, 95);
        }
      }
    }
  }

  return bestScore;
}

/**
 * Filtra y ordena ejercicios por relevancia usando el buscador inteligente de gimnasio.
 */
export function filterAndRankExercises(
  exercises: ExerciseLibraryItem[],
  query: string,
  groupFilter: "Todos" | MuscleGroup = "Todos"
): ExerciseLibraryItem[] {
  const byGroup =
    groupFilter === "Todos"
      ? exercises
      : exercises.filter((e) => e.muscle_group === groupFilter);

  const trimmed = query.trim();
  if (!trimmed) return byGroup;

  const scored: Array<{ item: ExerciseLibraryItem; score: number; idx: number }> = [];
  for (let i = 0; i < byGroup.length; i++) {
    const item = byGroup[i];
    const score = scoreExerciseMatch(item, trimmed);
    if (score > 0) {
      scored.push({ item, score, idx: i });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.idx - b.idx; // preservar prioridad original del catálogo
  });

  return scored.map((s) => s.item);
}
