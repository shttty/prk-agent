import { fileURLToPath } from "node:url";

export function defaultUiDir(): string {
  return fileURLToPath(new URL("../../../web/dist", import.meta.url));
}
