import { readPythonSource } from "../deployment-source/read-python-source.ts";
import FILE_LIMITS from "./file-limits.json" with { type: "json" };

export function buildResultSource(): string {
  return `import difflib, json, re
MAX_REQUEST_BYTES = ${FILE_LIMITS.MAX_REQUEST_BYTES}
MAX_RESULT_BYTES = ${FILE_LIMITS.MAX_RESULT_BYTES}

`
    + readPythonSource(new URL("./results/", import.meta.url));
}
