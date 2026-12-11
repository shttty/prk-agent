import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const COMPARE_KEY = randomBytes(32);

/** Constant-time string comparison via per-process keyed HMAC so mismatched lengths never throw or leak length. */
export function equalSecret(candidate: string, expected: string): boolean {
  const left = createHmac("sha256", COMPARE_KEY).update(candidate, "utf8").digest();
  const right = createHmac("sha256", COMPARE_KEY).update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}
