import type { BuiltinDelegationId } from "../../../../src/gateway/wire/web-types.ts";
export default {
  builtin: {
    gated: "仅在用户、项目规则或技能明确要求时委派。",
    restrained: "先自行摸底，只有多块独立工作或阅读量过大才委派。",
    eager: "定好方案就委派，单块重活也派，只保留三类例外。",
    always: "只定方案、分工、审差异和集成，小活也委派。",
    triage: "Main 分诊：杂活与调研派给轻量临时子会话，项目开发转给顶层项目会话。",
  } satisfies Record<BuiltinDelegationId, string>,
  delegationHint: { unknown: "此档位不在当前档位表中。" },
  delegationConstants: {
    option: "{{value}} · {{summary}}",
    label: "委派档位",
    unset: "不注入",
    description: "不向该角色注入委派策略，默认专注自身切片",
  },
} as const;
