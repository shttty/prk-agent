export function warning(ctx, member) {
  if (ctx.warned.has(member)) return;
  ctx.warned.add(member);
  const label = member.startsWith("pi.registerCommand") ? "unsupported remote capability" : "unsupported remote UI call";
  console.error(`[remote-extension host] ${label}: ${member}`);
}
