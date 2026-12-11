import type { Icon } from "@tabler/icons-react";
import { IconArchive } from "@tabler/icons-react";
import { IconBook2 } from "@tabler/icons-react";
import { IconCompass } from "@tabler/icons-react";
import { IconGitBranch } from "@tabler/icons-react";
import { IconKey } from "@tabler/icons-react";
import { IconLink } from "@tabler/icons-react";
import { IconNotes } from "@tabler/icons-react";
import { IconPuzzle } from "@tabler/icons-react";
import { IconServer2 } from "@tabler/icons-react";
import { IconSettings } from "@tabler/icons-react";
import { IconSparkles } from "@tabler/icons-react";
import { IconTool } from "@tabler/icons-react";
import { IconUserHeart } from "@tabler/icons-react";

export type SettingsSection = { id: string; label: string; Icon: Icon; hook: string };
export type SettingsSectionGroup = { id: string; label: string; items: readonly SettingsSection[] };

export const sectionGroups: readonly SettingsSectionGroup[] = [
  {
    id: "appearance",
    label: "外观与交互",
    items: [
      { id: "appearance", label: "外观与交互", Icon: IconSparkles, hook: "open-appearance" },
    ],
  },
  {
    id: "models",
    label: "模型与连接",
    items: [
      { id: "provider-auth", label: "账号登录", Icon: IconKey, hook: "open-provider-auth" },
      { id: "targets", label: "实例", Icon: IconServer2, hook: "open-targets" },
      { id: "entries", label: "入口", Icon: IconLink, hook: "open-entries" },
    ],
  },
  {
    id: "sessions",
    label: "会话与编排",
    items: [
      { id: "main-space", label: "Main 空间", Icon: IconCompass, hook: "open-main-space" },
      { id: "subsessions", label: "子会话", Icon: IconGitBranch, hook: "open-subsessions" },
      { id: "archive", label: "归档", Icon: IconArchive, hook: "open-archive" },
    ],
  },
  {
    id: "capabilities",
    label: "能力与扩展",
    items: [
      { id: "plugins", label: "插件", Icon: IconPuzzle, hook: "open-plugins" },
      { id: "skills", label: "Skills", Icon: IconBook2, hook: "open-skill-library" },
      { id: "tools", label: "工具", Icon: IconTool, hook: "open-tool-library" },
    ],
  },
  {
    id: "memory",
    label: "记忆与人格",
    items: [
      { id: "memory", label: "记忆", Icon: IconNotes, hook: "open-memory" },
      { id: "soul", label: "人格", Icon: IconUserHeart, hook: "open-soul" },
    ],
  },
  {
    id: "system",
    label: "系统与调试",
    items: [
      { id: "system", label: "系统与调试", Icon: IconSettings, hook: "open-system" },
    ],
  },
];

export const sections: readonly SettingsSection[] = sectionGroups.flatMap((group) => group.items);
