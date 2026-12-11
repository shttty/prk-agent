const HTML_EXTENSIONS = new Set(["html", "htm"]);

/** True for `/assets/*` or any path ending in a non-HTML file extension. */
export function isAssetPath(pathname: string): boolean {
  if (pathname.startsWith("/assets/")) return true;
  const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1);
  const dot = lastSegment.lastIndexOf(".");
  if (dot <= 0 || dot === lastSegment.length - 1) return false;
  return !HTML_EXTENSIONS.has(lastSegment.slice(dot + 1).toLowerCase());
}
