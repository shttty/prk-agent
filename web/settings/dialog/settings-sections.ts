import type { Icon } from "@tabler/icons-react";
import { IconArchive } from "@tabler/icons-react";
import { IconBook2 } from "@tabler/icons-react";
import { IconCompass } from "@tabler/icons-react";
import { IconCpu } from "@tabler/icons-react";
import { IconGitBranch } from "@tabler/icons-react";
import { IconKey } from "@tabler/icons-react";
import { IconLink } from "@tabler/icons-react";
import { IconNotes } from "@tabler/icons-react";
import { IconPackage } from "@tabler/icons-react";
import { IconPuzzle } from "@tabler/icons-react";
import { IconServer2 } from "@tabler/icons-react";
import { IconSettings } from "@tabler/icons-react";
import { IconSparkles } from "@tabler/icons-react";
import { IconTool } from "@tabler/icons-react";
import { IconUserHeart } from "@tabler/icons-react";

export type SettingsSection = { id: string; label: Extract<import("i18next").ParseKeys, `settings.sections.${string}`>; Icon: Icon; hook: string; dividerBefore?: boolean };

export const sections: readonly SettingsSection[] = [
  { id: "general", label: "settings.sections.general", Icon: IconSettings, hook: "open-general" },
  { id: "appearance", label: "settings.sections.appearance", Icon: IconSparkles, hook: "open-appearance" },
  { id: "targets", label: "settings.sections.targets", Icon: IconServer2, hook: "open-targets", dividerBefore: true },
  { id: "artifacts", label: "settings.sections.artifacts", Icon: IconPackage, hook: "open-artifacts" },
  { id: "provider-auth", label: "settings.sections.providerAuth", Icon: IconKey, hook: "open-provider-auth" },
  { id: "entries", label: "settings.sections.entries", Icon: IconLink, hook: "open-entries" },
  { id: "main-space", label: "settings.sections.mainSpace", Icon: IconCompass, hook: "open-main-space" },
  { id: "subsessions", label: "settings.sections.subsessions", Icon: IconGitBranch, hook: "open-subsessions" },
  { id: "tools", label: "settings.sections.tools", Icon: IconTool, hook: "open-tool-library" },
  { id: "plugins", label: "settings.sections.plugins", Icon: IconPuzzle, hook: "open-plugins" },
  { id: "skills", label: "settings.sections.skills", Icon: IconBook2, hook: "open-skill-library" },
  { id: "memory", label: "settings.sections.memory", Icon: IconNotes, hook: "open-memory" },
  { id: "soul", label: "settings.sections.soul", Icon: IconUserHeart, hook: "open-soul" },
  { id: "system", label: "settings.sections.system", Icon: IconCpu, hook: "open-system", dividerBefore: true },
  { id: "archive", label: "settings.sections.archive", Icon: IconArchive, hook: "open-archive" },
];
