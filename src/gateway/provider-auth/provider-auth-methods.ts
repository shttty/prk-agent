import type { providerAuthList } from "./list-providers.ts";
import type { providerAuthLoginStart } from "./start-login.ts";
import type { providerAuthLoginGet } from "./get-login.ts";
import type { providerAuthLoginRespond } from "./respond-login.ts";
import type { providerAuthLoginCancel } from "./cancel-login.ts";
import type { providerSourceSave } from "./save-provider-source.ts";
import type { providerAuthLogout } from "./logout-provider.ts";
import type { closeProviderAuth } from "./close-provider-auth.ts";

type WithoutContext<T> = T extends (ctx: never, ...args: infer A) => infer R ? (...args: A) => R : never;

export interface ProviderAuthMethods {
  providerAuthList: WithoutContext<typeof providerAuthList>;
  providerAuthLoginStart: WithoutContext<typeof providerAuthLoginStart>;
  providerAuthLoginGet: WithoutContext<typeof providerAuthLoginGet>;
  providerAuthLoginRespond: WithoutContext<typeof providerAuthLoginRespond>;
  providerAuthLoginCancel: WithoutContext<typeof providerAuthLoginCancel>;
  providerSourceSave: WithoutContext<typeof providerSourceSave>;
  providerAuthLogout: WithoutContext<typeof providerAuthLogout>;
  closeProviderAuth: WithoutContext<typeof closeProviderAuth>;
}
