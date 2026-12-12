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

const SECTION_ALIASES: Readonly<Record<string, string>> = {
  "visual-effects": "appearance",
};

export function resolveSettingsSection(initialSection: string | null, fullScreen: boolean): { section: string | null; addTarget: boolean } {
  if (initialSection === "targets:add") return { section: "targets", addTarget: true };
  const mapped = initialSection ? (SECTION_ALIASES[initialSection] ?? initialSection) : null;
  if (mapped && SECTION_IDS.has(mapped)) return { section: mapped, addTarget: false };
  return { section: fullScreen ? null : "general", addTarget: false };
}
