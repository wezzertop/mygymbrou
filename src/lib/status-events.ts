export type StatusUiCommand =
  | { type: "open_composer" }
  | { type: "open_manager" }
  | { type: "open_viewer"; authorId: string };

type Listener = (cmd: StatusUiCommand) => void;
const listeners = new Set<Listener>();

export function subscribeStatusUi(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(cmd: StatusUiCommand) {
  listeners.forEach((fn) => fn(cmd));
}

export function openStatusComposer() {
  emit({ type: "open_composer" });
}

export function openStatusManager() {
  emit({ type: "open_manager" });
}

export function openStatusViewer(authorId: string) {
  emit({ type: "open_viewer", authorId });
}

type RoutineBuilderListener = () => void;
const routineBuilderListeners = new Set<RoutineBuilderListener>();

export function subscribeStudentRoutineBuilder(
  listener: RoutineBuilderListener
): () => void {
  routineBuilderListeners.add(listener);
  return () => {
    routineBuilderListeners.delete(listener);
  };
}

export function openStudentRoutineBuilder() {
  routineBuilderListeners.forEach((fn) => fn());
}
