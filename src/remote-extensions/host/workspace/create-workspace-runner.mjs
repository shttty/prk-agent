import { createExtensionRuntime, ExtensionRunner } from "@earendil-works/pi-coding-agent";

export function createWorkspaceRunner(ctx, owner, callbackContext) {
  const extensions = [];
  for (const pkg of owner.packages) {
    if (pkg.error !== undefined) continue;
    if (pkg.projectExtension) {
      const project = pkg.projectExtension;
      extensions.push({ ...project, get handlers() { return projectHandlers(project, callbackContext); } });
      continue;
    }
    const hooks = pkg.handlers.map((id) => owner.handlers.get(id)).filter(({ event }) => fileEvents.includes(event));
    for (const [path, registrations] of Map.groupBy(hooks, (hook) => hook.path)) {
      extensions.push({
        path, resolvedPath: path, sourceInfo: { path, source: pkg.name, scope: "user", origin: "package" },
        tools: new Map(), commands: new Map(), flags: new Map(), shortcuts: new Map(), messageRenderers: new Map(),
        get handlers() {
          const active = registrations.filter((hook) => hook.enabled);
          return new Map(fileEvents.map((name) => [name, active.filter((hook) => hook.event === name)
            .map(({ handler }) => bindContext(handler, callbackContext))]));
        },
      });
    }
  }
  // The projection belongs to this call. Never rebind a project's runtime or UI across concurrent cells.
  const runner = new ExtensionRunner(extensions, createExtensionRuntime(), owner.snapshot.cwd,
    owner.sessionManager, ctx.facade(owner, "modelRegistry", {}));
  runner.onError(({ extensionPath, event, error }) => {
    console.error(`[${new Date().toISOString()}] [remote-extension host] ${extensionPath} ${event}: ${error}`);
  });
  return runner;
}

const fileEvents = ["tool_call", "tool_result"];

function projectHandlers(project, callbackContext) {
  return new Map(fileEvents.map((name) => [name, (project.handlers.get(name) ?? [])
    .map((handler) => bindContext(handler, callbackContext))]));
}

function bindContext(handler, callbackContext) {
  return (event) => {
    callbackContext.signal.throwIfAborted();
    return handler(event, callbackContext);
  };
}
