import { NextResponse } from "next/server";
import { MuscleGroup } from "@/types/database";
import {
  filterAndRankExercises,
  loadLiveExerciseCatalog,
} from "@/lib/live-exercise-catalog";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const group = (searchParams.get("group") as MuscleGroup | "Todos" | null) || "Todos";
    const q = searchParams.get("q")?.trim() || "";
    const limitParam = Number(searchParams.get("limit") || "0");
    const offsetParam = Math.max(0, Number(searchParams.get("offset") || "0"));

    const allExercises = await loadLiveExerciseCatalog();
    const exercises = filterAndRankExercises(allExercises, q, group);

    const total = exercises.length;
    const sliced =
      limitParam > 0
        ? exercises.slice(offsetParam, offsetParam + limitParam)
        : exercises.slice(offsetParam);

    return NextResponse.json({
      source: "free-exercise-db",
      total,
      exercises: sliced,
    });
  } catch {
    return NextResponse.json(
      { source: "free-exercise-db", total: 0, exercises: [] },
      { status: 200 }
    );
  }
}
