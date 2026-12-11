export type WebAuthMode = "disabled" | "persistent" | "rotate" | "static";

export type WebAuthState =
  | { readonly enabled: false; readonly mode: "disabled" }
  | {
    readonly enabled: true;
    readonly mode: "persistent" | "rotate" | "static";
    readonly token: string;
    readonly cookieValue: string;
    readonly persistentCookie: boolean;
    readonly tokenPath?: string;
  };
