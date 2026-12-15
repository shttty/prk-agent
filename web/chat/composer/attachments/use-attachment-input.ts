import { t } from "../../../i18n/assemble-i18n.ts";
import { useRef } from "react";
import { useState } from "react";
import { useCallback } from "react";
import type { ChangeEvent } from "react";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { StoredAttachment } from "../composer-types.ts";
import { uploadFile } from "../../../workspace/file-actions/upload-file.ts";
import { isRecord } from "../../../workbench/payloads/is-record.ts";
import { requestId } from "../../../workbench/store/requests/request-id.ts";

type AttachmentInput = { actions: ChatActions; sessionId: string; target: string | undefined };

/**
 * Each picked, pasted or dropped file streams at once to the session target's upload library (the file tree's upload
 * route), its chip showing the bytes sent; the send waits until every chip has its library path. Returns `add(files)`,
 * `open()` to raise the file picker, `inputProps` for the hidden `<input>` and `error` (the last refusal, "" when fine).
 */
export function useAttachmentInput({ actions, sessionId, target }: AttachmentInput) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const add = useCallback(async (files: Iterable<File> | ArrayLike<File>) => {
    const picked = Array.from(files);
    if (!picked.length) return;
    if (!sessionId || !target) { setError(t("composer.attachment.noTarget")); return; }
    setError("");
    const uploads = picked.map((file) => ({ file, attachment: { id: requestId(), name: file.name, type: file.type, size: file.size, loaded: 0 } satisfies StoredAttachment }));
    actions.setAttachments((current) => [...current, ...uploads.map(({ attachment }) => attachment)]);
    await Promise.all(uploads.map(async ({ file, attachment: { id } }) => {
      const url = `${actions.api.root}/sessions/${encodeURIComponent(sessionId)}/files/upload?${new URLSearchParams({ target, attachment: file.name })}`;
      try {
        const reply = await uploadFile(url, file, (loaded) => actions.updateAttachment(sessionId, id, { loaded }));
        if (!isRecord(reply) || typeof reply.path !== "string") throw new Error(t("composer.attachment.noPath"));
        actions.updateAttachment(sessionId, id, { loaded: file.size, path: reply.path });
      } catch (cause) { actions.updateAttachment(sessionId, id, { loaded: 0, error: cause instanceof Error ? cause.message : t("composer.attachment.failed") }); }
    }));
  }, [actions, sessionId, target]);
  const open = () => inputRef.current?.click();
  const inputProps = {
    ref: inputRef,
    type: "file",
    hidden: true,
    multiple: true,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      void add(event.target.files ?? []);
      event.target.value = "";
    },
  };
  return { add, open, inputProps, error };
}
