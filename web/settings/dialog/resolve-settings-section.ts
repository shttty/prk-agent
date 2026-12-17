export const SETTINGS_SECTION_ORDER: readonly string[] = [
  "general",
  "appearance",
  "targets",
  "artifacts",
  "provider-auth",
  "entries",
  "main-space",
  "subsessions",
  "tools",
  "plugins",
  "skills",
  "memory",
  "soul",
  "system",
  "archive",
];

const SECTION_IDS = new Set(SETTINGS_SECTION_ORDER);

export function resolveSettingsSection(initialSection: string | null, fullScreen: boolean): { section: string | null; addTarget: boolean } {
  if (initialSection === "targets:add") return { section: "targets", addTarget: true };
  if (initialSection && SECTION_IDS.has(initialSection)) return { section: initialSection, addTarget: false };
  return { section: fullScreen ? null : "general", addTarget: false };
}
