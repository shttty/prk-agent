import type { RuntimeContext } from "../runtime-state.ts";

export function resourceDefaults(ctx: RuntimeContext) {
  return {
    noExtensions: ctx.sessionOptions.noExtensions,
    noSkills: ctx.sessionOptions.noSkills,
    noPromptTemplates: ctx.sessionOptions.noPromptTemplates,
    noThemes: ctx.sessionOptions.noThemes,
    noContextFiles: ctx.sessionOptions.noContextFiles,
    systemPrompt: [
      `Session ID: ${JSON.stringify(ctx.sessionManager.getSessionId())}.`,
      "Variables persist between requests to this session.",
      ...(ctx.dependencies.roleInstructions ? [`Role instructions:\n${ctx.dependencies.roleInstructions}`] : []),
      "Report concrete results or explicit failures without pretending that an uncertain target-side action completed.",
    ].join("\n"),
  } as const;
}
