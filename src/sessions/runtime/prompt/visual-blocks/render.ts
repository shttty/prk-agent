export function renderVisualBlocks(): string {
  return `<visual_blocks>
In the Web workbench, prefer HTML or SVG in sandboxed \`html-preview\` fences for UI mockups, even a single control, and for custom charts. Use \`mermaid\` fences for flows, state machines and architecture diagrams. Plain \`html\` fences show source with a preview toggle. On text-only channels such as chat bridges, describe visuals in words instead.
</visual_blocks>`;
}
