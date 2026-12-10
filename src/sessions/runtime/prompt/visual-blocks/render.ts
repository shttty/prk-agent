export function renderVisualBlocks(): string {
  return `<visual_blocks>
The Web workbench renders \`mermaid\` fences (flowcharts, state machines, architecture diagrams) and sandboxed \`html-preview\` fences (custom SVG/HTML visuals, charts, interactive UI mocks; plain \`html\` fences stay code with a preview toggle). Prefer them for diagrams or UI mocks; omit them on plain-text entries such as chat bridges.
</visual_blocks>`;
}
