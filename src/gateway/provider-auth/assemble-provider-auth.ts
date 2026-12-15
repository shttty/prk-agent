import type { HostContext } from "../host/host-state.ts";
import type { ProviderAuthMethods } from "./provider-auth-methods.ts";
import { providerAuthList } from "./list-providers.ts";
import { providerAuthLoginStart } from "./start-login.ts";
import { providerAuthLoginGet } from "./get-login.ts";
import { providerAuthLoginRespond } from "./respond-login.ts";
import { providerAuthLoginCancel } from "./cancel-login.ts";
import { providerSourceSave } from "./save-provider-source.ts";
import { providerAuthLogout } from "./logout-provider.ts";
import { closeProviderAuth } from "./close-provider-auth.ts";

export function assembleProviderAuth(ctx: HostContext): ProviderAuthMethods {
  return {
    providerAuthList: providerAuthList.bind(undefined, ctx),
    providerAuthLoginStart: providerAuthLoginStart.bind(undefined, ctx),
    providerAuthLoginGet: providerAuthLoginGet.bind(undefined, ctx),
    providerAuthLoginRespond: providerAuthLoginRespond.bind(undefined, ctx),
    providerAuthLoginCancel: providerAuthLoginCancel.bind(undefined, ctx),
    providerSourceSave: providerSourceSave.bind(undefined, ctx),
    providerAuthLogout: providerAuthLogout.bind(undefined, ctx),
    closeProviderAuth: closeProviderAuth.bind(undefined, ctx),
  };
}
