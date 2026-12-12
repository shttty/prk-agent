export const SERVICE_TIERS = { standard: undefined, fast: "priority", ultrafast: "ultrafast" } as const;
export type SpeedLevel = keyof typeof SERVICE_TIERS;

export function speedLevel(value: unknown): value is SpeedLevel {
  return typeof value === "string" && Object.hasOwn(SERVICE_TIERS, value);
}
