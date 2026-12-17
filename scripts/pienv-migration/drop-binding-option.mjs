// Earlier migrations still validate against today's schema before the archive cutover.
export function dropBindingOption(config) {
  const value = config.limits?.bindingMessageChars;
  if (value === undefined) return false;
  if (!Number.isSafeInteger(value) || value < 1) throw new Error("Invalid legacy limits.bindingMessageChars");
  delete config.limits.bindingMessageChars;
  return true;
}
