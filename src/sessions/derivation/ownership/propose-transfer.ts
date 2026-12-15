import { requireInfo } from "../metadata/require-info.ts";
import { save } from "../metadata/save-state.ts";
import { change } from "../run-change.ts";
import { validateOwner } from "./validate-owner.ts";
import type { DerivationContext } from "../derivation-state.ts";

export async function transfer(ctx: DerivationContext, actor: string, child: string, owner: string) {
    actor = ctx.env.get(actor).manager.getSessionId();
    child = ctx.env.get(child).sessionId;
    owner = ctx.env.get(owner).manager.getSessionId();
    const childId = ctx.env.get(child).manager.getSessionId();
    return change(ctx, child, async () => {
      const state = requireInfo(ctx, child);
      if (!ctx.env.canControl(actor, child)) throw new Error("Cannot transfer this child: control requires main or an owner-chain ancestor.");
      validateOwner(ctx, child, owner);
      if (owner === state.owner) throw new Error("The selected session is already this child's parent.");
      save(ctx, child, { ...state, pendingOwner: owner });
      await ctx.env.deliver(actor, owner, `[Session transfer request / child=${childId} / from=${actor}]\nTask: ${state.task}\nAccept with session_manage({action:"accept",sessionId:${JSON.stringify(childId)}}). Until then, ${state.owner} remains the parent.`);
      return { pendingOwner: owner };
    });
  }
