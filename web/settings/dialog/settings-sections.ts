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

export type SettingsSection = { id: string; label: string; Icon: Icon; hook: string; dividerBefore?: boolean };

export const sections: readonly SettingsSection[] = [
  { id: "general", label: "通用", Icon: IconSettings, hook: "open-general" },
  { id: "appearance", label: "外观", Icon: IconSparkles, hook: "open-appearance" },
  { id: "targets", label: "实例", Icon: IconServer2, hook: "open-targets", dividerBefore: true },
  { id: "artifacts", label: "远程制品", Icon: IconPackage, hook: "open-artifacts" },
  { id: "provider-auth", label: "模型源", Icon: IconKey, hook: "open-provider-auth" },
  { id: "entries", label: "消息入口", Icon: IconLink, hook: "open-entries" },
  { id: "main-space", label: "Main 空间", Icon: IconCompass, hook: "open-main-space" },
  { id: "subsessions", label: "子会话", Icon: IconGitBranch, hook: "open-subsessions" },
  { id: "tools", label: "工具", Icon: IconTool, hook: "open-tool-library" },
  { id: "plugins", label: "插件", Icon: IconPuzzle, hook: "open-plugins" },
  { id: "skills", label: "Skills", Icon: IconBook2, hook: "open-skill-library" },
  { id: "memory", label: "记忆", Icon: IconNotes, hook: "open-memory" },
  { id: "soul", label: "人格", Icon: IconUserHeart, hook: "open-soul" },
  { id: "system", label: "系统", Icon: IconCpu, hook: "open-system", dividerBefore: true },
  { id: "archive", label: "归档", Icon: IconArchive, hook: "open-archive" },
];
