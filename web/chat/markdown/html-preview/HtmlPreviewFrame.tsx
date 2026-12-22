import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { useTranslation } from "react-i18next";
import "../visual/visual-block.css";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { buildHtmlPreviewDoc } from "./build-html-preview-doc.ts";
import { buildPreviewThemeVars } from "./build-preview-theme-vars.ts";
import {
  HTML_PREVIEW_ESCAPE_EVENT,
  HTML_PREVIEW_HEIGHT_EVENT,
  HTML_PREVIEW_MAX_HEIGHT,
  HTML_PREVIEW_MIN_HEIGHT,
  HTML_PREVIEW_READY_EVENT,
  HTML_PREVIEW_SYNC_EVENT,
} from "./html-preview-constants.ts";

type HtmlPreviewFrameProps = {
  code: string;
  theme: VisualThemeSnapshot;
  modalOpen: boolean;
  visible: boolean;
  inlineHeight: number;
  onInlineHeightChange: (height: number) => void;
  onEscape: () => void;
};

type ParsedPreviewMessage =
  | { kind: "ready" }
  | { kind: "escape" }
  | { kind: "height"; height: number };

/** Single opaque-origin sandboxed iframe (`allow-scripts` only) synced live via `postMessage` without reloading `srcDoc`. */
export function HtmlPreviewFrame({
  code,
  theme,
  modalOpen,
  visible,
  inlineHeight,
  onInlineHeightChange,
  onEscape,
}: HtmlPreviewFrameProps) {
  const { t } = useTranslation();
  const channelId = useId();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const recordingEvents = useWorkbench(state => state.recordingEvents);
  useEffect(() => iframeRef.current ? recordingEvents?.board(iframeRef.current) : undefined, [recordingEvents]);
  const [docSeed, setDocSeed] = useState(() => ({ code, theme }));
  if (docSeed.code !== code) setDocSeed({ code, theme });
  const srcDoc = useMemo(() => buildHtmlPreviewDoc(docSeed.code, docSeed.theme, channelId), [docSeed, channelId]);

  const latestRef = useRef({ modalOpen, visible, theme, onInlineHeightChange, onEscape });
  useLayoutEffect(() => {
    latestRef.current = { modalOpen, visible, theme, onInlineHeightChange, onEscape };
  });

  const postSync = useCallback((remeasure: boolean) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const { modalOpen: open, theme: currentTheme } = latestRef.current;
    win.postMessage({
      type: HTML_PREVIEW_SYNC_EVENT,
      id: channelId,
      mode: open ? "modal" : "inline",
      scheme: currentTheme.scheme,
      vars: buildPreviewThemeVars(currentTheme),
      remeasure,
    }, "*");
  }, [channelId]);

  const wasVisibleRef = useRef(visible);
  useLayoutEffect(() => {
    const becameVisible = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    postSync(becameVisible);
  }, [modalOpen, visible, theme, postSync]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = parsePreviewMessage(event.data, channelId);
      if (!message) return;
      if (message.kind === "ready") {
        postSync(false);
        return;
      }
      if (message.kind === "escape") {
        if (latestRef.current.modalOpen) latestRef.current.onEscape();
        return;
      }
      if (latestRef.current.modalOpen || !latestRef.current.visible) return;
      const clamped = Math.min(HTML_PREVIEW_MAX_HEIGHT, Math.max(HTML_PREVIEW_MIN_HEIGHT, message.height));
      latestRef.current.onInlineHeightChange(clamped);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [channelId, postSync]);

  return (
    <iframe
      ref={iframeRef}
      title={t("markdown.frame.title")}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={srcDoc}
      onLoad={() => postSync(false)}
      tabIndex={modalOpen ? undefined : -1}
      aria-hidden={modalOpen ? undefined : true}
      data-visual-theme={theme.scheme}
      data-preview-mode={modalOpen ? "modal" : "inline"}
      className={modalOpen ? "pi-html-frame pi-html-frame-modal" : "pi-html-frame"}
      style={modalOpen ? { colorScheme: theme.scheme } : { height: inlineHeight, colorScheme: theme.scheme }}
    />
  );
}

function parsePreviewMessage(data: unknown, channelId: string): ParsedPreviewMessage | null {
  if (typeof data !== "object" || data === null) return null;
  if (!("type" in data) || !("id" in data) || data.id !== channelId) return null;
  if (data.type === HTML_PREVIEW_READY_EVENT) return { kind: "ready" };
  if (data.type === HTML_PREVIEW_ESCAPE_EVENT) return { kind: "escape" };
  if (data.type !== HTML_PREVIEW_HEIGHT_EVENT || !("height" in data)) return null;
  if (typeof data.height !== "number" || !Number.isFinite(data.height) || data.height <= 0) return null;
  return { kind: "height", height: Math.round(data.height) };
}
