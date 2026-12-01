export function renderReplyImages(): string {
  return `<reply_images>
Reply with a target image using \`![Alt](./image.png)\`. Paths may be absolute, ~/ or relative to the session cwd. Formats: PNG, JPEG, GIF, WebP.
</reply_images>`;
}
