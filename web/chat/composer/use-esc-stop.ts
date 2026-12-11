import { useCallback, useEffect, useRef, useState } from "react";
import type { StopTarget } from "../../workbench/store/messages/message-types.ts";
import { ESC_STOP_WINDOW_MS, stepEscStop, type EscStopArmed } from "./esc-stop-sequence.ts";

type UseEscStopArgs = {
  canStop: boolean;
  stopTarget: StopTarget | null;
  promptKey: string;
  onStop: () => void;
};

function stopBindingKey(canStop: boolean, stopTarget: StopTarget | null): string | null {
  if (!canStop || !stopTarget) return null;
  const cell = stopTarget.cell ? `${stopTarget.cell.kernelId}/${stopTarget.cell.cellId}` : "";
  return `${stopTarget.sessionId}:${stopTarget.streamId ?? ""}:${stopTarget.operationId ?? ""}:${cell}`;
}

/** Manages the double-Escape confirmation window bound to the active stop target and clears on run/prompt changes. */
export function useEscStop({ canStop, stopTarget, promptKey, onStop }: UseEscStopArgs) {
  const bindingKey = stopBindingKey(canStop, stopTarget);
  const [armed, setArmed] = useState(false);
  const armedRef = useRef<EscStopArmed>(null);
  const timerRef = useRef<number | null>(null);

  const disarm = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    armedRef.current = null;
    setArmed(false);
  }, []);

  useEffect(() => {
    disarm();
    return disarm;
  }, [bindingKey, promptKey, disarm]);

  const pressEscape = useCallback((): boolean => {
    const next = stepEscStop(armedRef.current, bindingKey, performance.now(), ESC_STOP_WINDOW_MS);
    if (next.action === "ignore") return false;
    if (next.action === "stop") {
      disarm();
      onStop();
      return true;
    }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    armedRef.current = next.armed;
    setArmed(true);
    timerRef.current = window.setTimeout(disarm, ESC_STOP_WINDOW_MS);
    return true;
  }, [bindingKey, disarm, onStop]);

  return { armed, pressEscape, disarm };
}
