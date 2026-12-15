import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ModelsDocument } from "./models-document-types.ts";
import { WireError } from "../wire/create-error.ts";

export function readModelsDocument(agentDir: string): ModelsDocument {
  try {
    const document: ModelsDocument = JSON.parse(readFileSync(join(agentDir, "models.json"), "utf8"));
    if (document?.providers && typeof document.providers === "object" && !Array.isArray(document.providers)) return document;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return { providers: {} };
  }
  throw new WireError("INVALID_REQUEST", "MODELS_DOCUMENT_INVALID");
}
