import type { Code, Nodes, Root } from "mdast";
import type { Properties } from "hast";
import { isFenceClosed } from "./is-fence-closed.ts";

const VISUAL_LANGUAGES = new Set(["mermaid", "html", "html-preview"]);
const PREVIEW_META = /\bpreview\b/i;

type FileLike = { value?: unknown };
type CodeDataWithProps = { hProperties?: Properties };

/** Remark plugin that marks unclosed visual fences and `html preview` metadata on hast properties. */
export function annotateVisualFences() {
  return (tree: Root, file: FileLike): void => {
    const source = typeof file.value === "string" ? file.value : "";
    walk(tree, source);
  };
}

function walk(node: Nodes, source: string): void {
  if (node.type === "code") annotateCode(node, source);
  if ("children" in node) for (const child of node.children) walk(child, source);
}

function annotateCode(node: Code, source: string): void {
  const lang = node.lang?.toLowerCase();
  const previewFile = lang === "html-preview-file";
  if (!previewFile && (!lang || !VISUAL_LANGUAGES.has(lang))) return;
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  const closed = source && start !== undefined && end !== undefined ? isFenceClosed(source.slice(start, end), node.value) : !previewFile;
  const autoPreview = lang === "html" && PREVIEW_META.test(node.meta ?? "");
  if (closed && !autoPreview && !previewFile) return;
  const data: CodeDataWithProps = node.data ? { ...node.data } : {};
  const properties: Properties = { ...data.hProperties };
  if (!closed || previewFile) properties.dataFenceOpen = String(!closed);
  if (autoPreview) properties.dataHtmlPreview = "true";
  data.hProperties = properties;
  node.data = data;
}
