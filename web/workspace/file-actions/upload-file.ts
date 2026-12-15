import { t } from "../../i18n/assemble-i18n.ts";
import { readJsonResponse } from "../../workbench/store/requests/read-json-response.js";

export function uploadFile(url: string, file: File, onProgress: (loaded: number) => void) {
  return new Promise<unknown>((resolve, reject) => {
    // XHR sends the File directly and reports browser upload bytes without buffering it in JS.
    const request = new XMLHttpRequest();
    request.upload.addEventListener("progress", ({ loaded }) => onProgress(loaded));
    request.addEventListener("load", () => {
      try { resolve(readJsonResponse(request.responseText, request.status)); }
      catch (error) { reject(error); }
    });
    request.addEventListener("error", () => reject(new Error(t("files.upload.interrupted"))));
    request.addEventListener("abort", () => reject(new Error(t("files.upload.aborted"))));
    request.open("POST", url);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.send(file);
  });
}
