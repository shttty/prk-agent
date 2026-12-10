import "../visual/visual-block.css";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { buildHtmlPreviewDoc } from "./build-html-preview-doc.ts";
import {
  HTML_PREVIEW_DEFAULT_HEIGHT,
  HTML_PREVIEW_HEIGHT_EVENT,
  HTML_PREVIEW_MAX_HEIGHT,
  HTML_PREVIEW_MIN_HEIGHT,
} from "./html-preview-constants.ts";

type HtmlPreviewFrameProps = {
  code: string;
  theme: VisualThemeSnapshot;
  fullscreen?: boolean;
};

/** Sandboxed opaque-origin iframe (`allow-scripts` only, never `allow-same-origin`) with clamped height sync. */
export function HtmlPreviewFrame({ code, theme, fullscreen = false }: HtmlPreviewFrameProps) {
  const channelId = useId();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = useState(HTML_PREVIEW_DEFAULT_HEIGHT);
  const srcDoc = useMemo(() => buildHtmlPreviewDoc(code, theme, channelId, fullscreen), [code, theme, channelId, fullscreen]);

  useEffect(() => {
    if (fullscreen) return undefined;
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const reported = parseHeightMessage(event.data, channelId);
      if (reported === null) return;
      const clamped = Math.min(HTML_PREVIEW_MAX_HEIGHT, Math.max(HTML_PREVIEW_MIN_HEIGHT, reported));
      setHeight((current) => current === clamped ? current : clamped);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [channelId, fullscreen]);

  return (
    <iframe
      ref={iframeRef}
      title="HTML 预览"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={srcDoc}
      className={fullscreen ? "pi-html-frame-fullscreen" : "pi-html-frame"}
      style={fullscreen ? undefined : { height }}
    />
  );
}

function parseHeightMessage(data: unknown, channelId: string): number | null {
  if (typeof data !== "object" || data === null) return null;
  if (!("type" in data) || !("id" in data) || !("height" in data)) return null;
  if (data.type !== HTML_PREVIEW_HEIGHT_EVENT || data.id !== channelId) return null;
  return typeof data.height === "number" && Number.isFinite(data.height) ? Math.round(data.height) : null;
}
