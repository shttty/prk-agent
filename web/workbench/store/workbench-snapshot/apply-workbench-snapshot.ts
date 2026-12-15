import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import type { SessionRow } from "../store-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { normalizeSession } from "../../payloads/normalize-session.ts";
import { patchSession } from "../updates/patch-session.ts";
import { patch } from "../updates/patch.ts";
import { normalizeTarget } from "../../payloads/normalize-target.ts";
import { normalizeUnreadableSession } from "../../payloads/normalize-unreadable-session.ts";
import { unreadableSelection } from "../selection/unreadable-selection.ts";
import { clearSelection } from "../selection/clear-selection.ts";
import { normalizeEntry } from "../../payloads/normalize-entry.ts";
import { normalizeProject } from "../../payloads/normalize-project.ts";
import { newerEnvironment } from "../targets/newer-environment.ts";
import { parseDelegationPolicies } from "./parse-delegation-policies.ts";
import type { ArchiveGroup } from "../../../../src/gateway/wire/web-types.ts";

/** Take a whole workbench (stream snapshot or an instance mutation's answer) as the page's base. Throws when it is not one. */
export function applyWorkbenchSnapshot(ctx: StoreContext, body: unknown, fromStream = false) {
  if (!isRecord(body) || !Array.isArray(body.targets) || !Array.isArray(body.sessions)) {
    throw new Error(t("workbench.snapshot.unconfirmed"));
  }
  const delegationPolicies = fromStream ? parseDelegationPolicies(body.delegationPolicies) : null;
  if (fromStream && !delegationPolicies) throw new Error(t("workbench.snapshot.invalidPolicies"));
  const sessions = new Map<string, SessionRow>();
  for (const value of body.sessions) {
    const sessionRow = normalizeSession(value);
    if (!sessionRow) continue;
    const previous = ctx.state.sessions.get(sessionRow.sessionId);
    sessions.set(sessionRow.sessionId, { ...sessionRow, ...(previous?.done ? { done: true } : {}), ...(previous?.recentActivityAt === undefined ? {} : { recentActivityAt: previous.recentActivityAt }) });
  }
  const unreadableSessions = Array.isArray(body.unreadableSessions) ? body.unreadableSessions.map(normalizeUnreadableSession).filter((issue) => issue !== null) : [];
  // A session that became unreadable is no longer a chat: close it instead of carrying its stale sessionRow over.
  if (unreadableSelection(ctx, unreadableSessions)) {
    clearSelection(ctx, sessions);
  } else {
    const selectedId = ctx.state.selectedSessionId;
    const previousRow = selectedId ? ctx.state.sessions.get(selectedId) : undefined;
    if (selectedId && previousRow && !sessions.has(selectedId)) sessions.set(selectedId, previousRow);
    const selected = selectedId ? sessions.get(selectedId) : undefined;
    const held = ctx.state.session.snapshot;
    if (held && selected?.sessionId === held.sessionId && selected.state === "sleeping") patchSession(ctx, { snapshot: { ...held, state: "sleeping" } });
  }
  patch(ctx, {
    // A snapshot (stream frame or an HTTP mutation answer) never rolls an instance's environment back within its stream.
    targets: body.targets.map(normalizeTarget).filter((target) => target !== null).map((target) => {
      const current = ctx.state.targets.find((item) => item.id === target.id)?.environment;
      const environment = target.environment ? newerEnvironment(current, target.environment) : current;
      return environment ? { ...target, environment } : target;
    }),
    sessions,
    ...(Array.isArray(body.projects) ? { projects: body.projects.map(normalizeProject).filter((project) => project !== null) } : {}),
    archive: Array.isArray(body.archive) ? body.archive.filter((group): group is ArchiveGroup => isRecord(group) && typeof group.group === "string" && Array.isArray(group.sessions)) : [],
    unreadableSessions,
    // Entries and policies follow the collection stream, never an out-of-order HTTP mutation snapshot.
    ...(fromStream && { entries: Array.isArray(body.entries) ? body.entries.map(normalizeEntry).filter((entry) => entry !== null) : [] }),
    ...(delegationPolicies && { delegationPolicies }),
    service: "ready",
  });
}
