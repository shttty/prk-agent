export type ProviderAuthType = "oauth" | "api_key";

export type ProviderAuthSource =
  | "stored"
  | "runtime"
  | "environment"
  | "fallback"
  | "models_json_key"
  | "models_json_command";

export interface ProviderSourceInput {
  readonly providerId: string;
  readonly create: boolean;
  readonly name: string;
  readonly api?: string;
  readonly baseUrl?: string;
  /** Omit to preserve, null to inherit, false for direct. */
  readonly proxy?: string | false | null;
}

export type ProviderSourceResult = { refreshed: boolean };

export interface ProviderAuthEntry {
  readonly custom?: {
    readonly api?: string;
    readonly baseUrl?: string;
    readonly proxy: "default" | "direct" | "custom";
    readonly keyProtected: boolean;
  };
  readonly id: string;
  readonly name: string;
  readonly configured: boolean;
  readonly activeType?: ProviderAuthType;
  readonly source?: ProviderAuthSource;
  readonly sourceLabel?: string;
  readonly storedType?: ProviderAuthType;
  readonly canLogout: boolean;
  readonly methods: {
    readonly oauth?: {
      readonly name: string;
      readonly loginLabel?: string;
      readonly isSubscription?: boolean;
    };
    readonly apiKey?: {
      readonly name: string;
    };
  };
  readonly activeLoginId?: string;
}

export interface ProviderAuthList {
  readonly sourceApis: readonly string[];
  readonly providers: readonly ProviderAuthEntry[];
}

export interface ProviderAuthInfoLink {
  readonly url: string;
  readonly label?: string;
}

export type ProviderAuthEvent =
  | { readonly seq: number; readonly type: "progress"; readonly message: string }
  | { readonly seq: number; readonly type: "info"; readonly message: string; readonly links?: readonly ProviderAuthInfoLink[] }
  | { readonly seq: number; readonly type: "auth_url"; readonly url: string; readonly instructions?: string }
  | {
      readonly seq: number;
      readonly type: "device_code";
      readonly userCode: string;
      readonly verificationUri: string;
      readonly openBrowserOnConfirm?: boolean;
      readonly copyCodeOnConfirm?: boolean;
      readonly intervalSeconds?: number;
      readonly expiresInSeconds?: number;
    };

export type ProviderAuthPrompt =
  | { readonly promptId: string; readonly type: "text"; readonly message: string; readonly placeholder?: string }
  | { readonly promptId: string; readonly type: "secret"; readonly message: string; readonly placeholder?: string }
  | { readonly promptId: string; readonly type: "manual_code"; readonly message: string; readonly placeholder?: string }
  | {
      readonly promptId: string;
      readonly type: "select";
      readonly message: string;
      readonly options: readonly { readonly id: string; readonly label: string; readonly description?: string }[];
    };

export type ProviderLoginStatus = "running" | "waiting_input" | "succeeded" | "failed" | "cancelled";

export interface ProviderLoginSnapshot {
  readonly loginId: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly type: ProviderAuthType;
  readonly status: ProviderLoginStatus;
  readonly events: readonly ProviderAuthEvent[];
  readonly prompt: ProviderAuthPrompt | null;
  readonly error?: string;
  readonly catalogWarning?: string;
  readonly startedAt: string;
  readonly updatedAt: string;
  readonly finishedAt?: string;
}

export interface ProviderLogoutResult {
  readonly providerId: string;
  readonly removed: boolean;
  readonly warning?: string;
}

export interface ProviderAuthLoginStartInput {
  readonly providerId: string;
  readonly type: ProviderAuthType;
}

export interface ProviderAuthLoginRespondInput {
  readonly loginId: string;
  readonly promptId: string;
  readonly value: string;
}
