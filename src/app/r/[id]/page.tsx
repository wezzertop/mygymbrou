import React from "react";
import { PublicRoutineViewer } from "@/components/PublicRoutineViewer";

export default async function PublicRoutinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicRoutineViewer routineId={id} />;
}
