import type { ModelDefaults } from "../../config/session/session-options.ts";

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

export type ModelDefaultsSettings = { readonly manual: ModelDefaults; readonly automatic: ModelDefaults };
export type ModelDefaultsChange =
  | { manual: { model: string } | { thinkingLevel: NonNullable<ModelDefaults["thinkingLevel"]> } }
  | { automatic: ModelDefaults };
