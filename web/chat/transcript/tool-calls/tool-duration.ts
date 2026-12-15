import { t } from "../../../i18n/assemble-i18n.ts";

export function toolDuration(milliseconds: number | null): string {
  if (milliseconds === null) return t("toolCalls.duration.missing");
  const seconds = milliseconds / 1000;
  return `${seconds < 10 ? seconds.toFixed(2) : seconds.toFixed(1)}s`;
}
