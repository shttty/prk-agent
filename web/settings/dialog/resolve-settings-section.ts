const SECTION_IDS = new Set([
  "appearance",
  "provider-auth", "targets", "entries",
  "main-space", "subsessions", "archive",
  "plugins", "skills", "tools",
  "memory", "soul",
  "system",
]);

const SECTION_ALIASES: Readonly<Record<string, string>> = {
  general: "appearance",
  "visual-effects": "appearance",
  artifacts: "system",
};

export function resolveSettingsSection(initialSection: string | null, fullScreen: boolean): { section: string | null; addTarget: boolean } {
  if (initialSection === "targets:add") return { section: "targets", addTarget: true };
  const mapped = initialSection ? (SECTION_ALIASES[initialSection] ?? initialSection) : null;
  if (mapped && SECTION_IDS.has(mapped)) return { section: mapped, addTarget: false };
  return { section: fullScreen ? null : "appearance", addTarget: false };
}
