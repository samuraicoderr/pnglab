import { useCallback, useRef, useState } from "react";

/** Soft memory budget for the undo stack (~96 MB of raw pixel data). */
const MAX_HISTORY_BYTES = 96 * 1024 * 1024;
const HARD_MAX_STATES = 60;
const MIN_STATES = 4;

function maxStatesFor(snapshot: ImageData) {
  const bytesPerState = Math.max(snapshot.width * snapshot.height * 4, 1);
  return Math.min(
    HARD_MAX_STATES,
    Math.max(MIN_STATES, Math.floor(MAX_HISTORY_BYTES / bytesPerState))
  );
}

export type HistoryApi = {
  canUndo: boolean;
  canRedo: boolean;
  step: number;
  total: number;
  push: (snapshot: ImageData | null) => void;
  undo: () => ImageData | null;
  redo: () => ImageData | null;
  reset: (snapshot: ImageData | null) => void;
};

/**
 * Linear undo/redo history of canvas snapshots.
 * Pushing after an undo discards the abandoned redo branch (standard editor behaviour).
 */
export function useHistory(): HistoryApi {
  const stackRef = useRef<ImageData[]>([]);
  const indexRef = useRef(-1);
  const [meta, setMeta] = useState({ index: -1, total: 0 });

  const sync = useCallback(() => {
    setMeta({ index: indexRef.current, total: stackRef.current.length });
  }, []);

  const reset = useCallback(
    (snapshot: ImageData | null) => {
      stackRef.current = snapshot ? [snapshot] : [];
      indexRef.current = snapshot ? 0 : -1;
      sync();
    },
    [sync]
  );

  const push = useCallback(
    (snapshot: ImageData | null) => {
      if (!snapshot) return;
      const next = stackRef.current.slice(0, indexRef.current + 1);
      next.push(snapshot);
      const limit = maxStatesFor(snapshot);
      while (next.length > limit) next.shift();
      stackRef.current = next;
      indexRef.current = next.length - 1;
      sync();
    },
    [sync]
  );

  const undo = useCallback(() => {
    if (indexRef.current <= 0) return null;
    indexRef.current -= 1;
    sync();
    return stackRef.current[indexRef.current] ?? null;
  }, [sync]);

  const redo = useCallback(() => {
    if (indexRef.current >= stackRef.current.length - 1) return null;
    indexRef.current += 1;
    sync();
    return stackRef.current[indexRef.current] ?? null;
  }, [sync]);

  return {
    canUndo: meta.index > 0,
    canRedo: meta.index >= 0 && meta.index < meta.total - 1,
    step: meta.index + 1,
    total: meta.total,
    push,
    undo,
    redo,
    reset,
  };
}
