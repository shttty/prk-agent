export interface ManualProvider extends Record<string, unknown> {
  name?: string;
  baseUrl?: string;
  api?: string;
  apiKey?: string;
  models?: Record<string, unknown>[];
  proxy?: string | false;
}

export interface ModelsDocument {
  providers: Record<string, ManualProvider>;
}
