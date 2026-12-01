import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

export async function installShakeFixture(root) {
  const extensions = join(root, "agent", "extensions");
  await mkdir(extensions);
  await writeFile(join(extensions, "shake-fixture.js"), `export default (pi) => {
    for (const [name, content] of Object.entries({
      old_first: [{ type: "text", text: "FIRST_TOOL_MARKER 🚧 ".repeat(1_000) }],
      old_second: [{ type: "text", text: "SECOND_TOOL_MARKER ".repeat(600) }],
      skill_protected: [{ type: "text", text: "SKILL_TOOL_MARKER ".repeat(280) }],
      old_image: [{ type: "text", text: "image caption" }, { type: "image", data: ${JSON.stringify(pixel)}, mimeType: "image/png" }],
    })) pi.registerTool({ name, label: name, description: name, parameters: { type: "object", properties: {} },
      async execute() { return { content, details: {} }; } });
  };`);
}
