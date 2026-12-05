export const BRIDGE_LIMITS = {
  browsers: 16,
  pending: 256,
  payloadBytes: 16 * 1024 * 1024,
  requestTimeoutMs: 30_000,
  pingIntervalMs: 15_000,
  livenessTimeoutMs: 45_000,
  nameChars: 80,
} as const;
