import type { HostContext } from "../../host/host-state.ts";

export async function admitInput<T>(ctx: HostContext, sessionId: string, action: () => Promise<T>, wakeSleeping = true): Promise<T> {
  while (ctx.lifecycle.transitions.has(sessionId)) await ctx.lifecycle.transitions.get(sessionId);
  return ctx.methods.runtimeChange(async () => {
   // Admit input to an awake host synchronously, including peer notifications en route from a settling child.
   if (wakeSleeping && ctx.methods.storedSession(sessionId).sleeping) await ctx.methods.wake(sessionId);
   const binding = ctx.sessionHosts.hostBindings.get(sessionId);
   if (binding) binding.idleSince = undefined;
   try { return await action(); }
   finally { if (binding) binding.idleSince = undefined; }
  });
 }
