

export interface ModelCatalog {
 readonly models: readonly {
  readonly value: string;
  readonly label: string;
  readonly provider: string;
  readonly thinkingLevels: readonly string[];
  readonly supportsSpeed?: boolean;
  readonly contextWindow: number;
 }[];
 readonly defaultModel?: string;
 readonly defaultThinkingLevel?: string;
}

/** A catalog listed after an explicit refresh; `refreshWarnings` lists providers that kept their stored catalogs. */
export type ModelCatalogRefresh = ModelCatalog & { readonly refreshWarnings?: readonly string[] };
