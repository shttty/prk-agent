import type { HostContext } from "../host/host-state.ts";
import type { MainSpaceSettings } from "../../config/main/main-types.ts";
import { DEFAULT_MAIN_DELEGATION_LEVEL } from "../../config/session/delegation-levels.ts";

export function mainSpaceGet(ctx: HostContext): MainSpaceSettings {
  return {
    main: ctx.host.config.main,
    defaults: {
      delegation: DEFAULT_MAIN_DELEGATION_LEVEL,
      defaultSubscribe: false,
    },
  };
}
