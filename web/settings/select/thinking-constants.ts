import type { MainSpaceConfig } from "../../../src/gateway/wire/web-types.ts";

export const ALL_THINKING: readonly NonNullable<MainSpaceConfig["thinkingLevel"]>[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
