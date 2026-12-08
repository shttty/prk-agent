export function isArtifactDigest(value: string): boolean {
  return /^[a-f0-9]{64}$/u.test(value);
}
