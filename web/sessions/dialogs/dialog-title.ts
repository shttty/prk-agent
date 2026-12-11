import type { DialogRequest } from "./dialog-request-types.ts";

const TITLES: Record<string, string> = { create: "新建会话", "create-main": "新建 main 会话", "create-project": "新建项目", project: "所属项目", rename: "重命名会话", "rename-project": "重命名项目", derivation: "派生会话管理", archive: "归档会话", "archive-project": "归档项目内全部会话", retarget: "换到新的执行环境", "switch-cwd": "切换工作目录" };

export function dialogTitle(dialog: DialogRequest | null): string {
  if (dialog?.type === "project-memory") return `${dialog.project.name} · 项目记忆`;
  if (dialog?.type === "project-defaults") return `${dialog.project.name} · 默认目录设置`;
  return (dialog && TITLES[dialog.type]) || "管理";
}
