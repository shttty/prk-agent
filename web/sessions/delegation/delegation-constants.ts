import type { DelegationLevel } from "../../../src/gateway/wire/web-types.ts";

/** Delegation level copy shared by session details, subsession defaults and the role editor. Wording follows the
 * Gateway's prompt policy (src/plugins/sessions/prompt/render-policy.ts). */
export const DELEGATION_LEVELS: readonly DelegationLevel[] = ["gated", "restrained", "eager"];

export const DELEGATION_LABEL = "委派档位";

export const DELEGATION_COPY: Readonly<Record<DelegationLevel, { name: string; text: string }>> = {
  gated: { name: "按需", text: "仅在明确要求、AGENTS.md 或 skill 指定时派发" },
  restrained: { name: "克制", text: "先自行摸底，仅在多片独立工作或读集过大时派发" },
  eager: { name: "积极", text: "方案定下后积极派发独立工作，并行只读调研未知模块" },
};

/** A role without its own level: no delegation policy reaches its prompt. */
export const DELEGATION_UNSET = { name: "不注入", text: "不向该角色注入委派策略，默认专注自身切片" };

export const DELEGATION_OPTIONS = DELEGATION_LEVELS.map((value) => ({ value, label: `${value} · ${DELEGATION_COPY[value].name}` }));
