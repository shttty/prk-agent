// DevTools Snippet: navigate the SAME tab to a same-origin static resource without the app first.
// const plan = planPrkTab(); plan.keys; plan.apply(); plan.rollback();
// Keep plan (including its original strings) until verified. Navigation discards the backup.
globalThis.planPrkTab = function planPrkTab() {
  const prefix = `${location.origin}/api:sessions-v1:session:`;
  const changes = [];
  for (const key of Object.keys(sessionStorage)) {
    if (!key.startsWith(prefix) || key === prefix) continue;
    const before = sessionStorage.getItem(key);
    try {
      const saved = JSON.parse(before);
      if (!record(saved)) throw new Error("Invalid session");
      const original = JSON.stringify(saved);
      migrateReferences(saved.references, "draft");
      const receipts = saved.sendReceipts;
      if (receipts !== undefined && !Array.isArray(receipts)) throw new Error("Invalid sendReceipts");
      for (const [index, receipt] of (receipts ?? []).entries()) {
        if (!Array.isArray(receipt) || !record(receipt[1])) throw new Error(`Invalid receipt ${index}`);
        const { optimistic } = receipt[1];
        if (optimistic === undefined) continue;
        if (!record(optimistic)) throw new Error(`Invalid optimistic receipt ${index}`);
        migrateReferences(optimistic.references, `receipt ${index}`);
      }
      if ("scrollTop" in saved || "presentation" in saved) {
        if (!("presentation" in saved)) saved.presentation = {};
        const view = saved.presentation;
        if (!record(view)) throw new Error("Invalid presentation");
        if ("scrollTop" in saved) {
          view.scrollTop ??= saved.scrollTop;
          delete saved.scrollTop;
        }
        if ("scrollTop" in view && (!Number.isFinite(view.scrollTop) || view.scrollTop < 0)) throw new Error("Invalid scrollTop");
        if (!("atEnd" in view)) view.atEnd = !(typeof view.anchor?.key === "string" || view.scrollTop);
        if (typeof view.atEnd !== "boolean") throw new Error("Invalid atEnd");
      }
      const after = JSON.stringify(saved);
      if (after !== original) {
        if (original !== before) throw new Error("Cannot round-trip original JSON exactly");
        changes.push({ key, before, after });
      }
    } catch (cause) {
      throw new Error(`${key}: ${cause.message}`, { cause });
    }
  }

  function replace(from, to) {
    const pending = changes.filter(change => {
      const current = sessionStorage.getItem(change.key);
      if (current === change[to]) return false;
      if (current !== change[from]) throw new Error(`Storage changed: ${change.key}`);
      return true;
    });
    for (const change of pending) sessionStorage.setItem(change.key, change[to]);
    return pending.length;
  }

  return {
    keys: changes.map(change => change.key),
    backup: () => changes.map(({ key, before }) => [key, before]),
    apply: () => replace("before", "after"),
    rollback: () => replace("after", "before"),
  };

  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function migrateReferences(refs, owner) {
    if (refs === undefined) return;
    if (!Array.isArray(refs)) throw new Error(`Invalid references in ${owner}`);
    for (const [index, ref] of refs.entries()) {
      if (record(ref) && "targetIdentity" in ref) {
        if (ref.type !== "target-file" || !ref.target || ref.targetIdentity !== ref.target) {
          throw new Error(`Unresolved legacy target on reference ${index} in ${owner}`);
        }
        delete ref.targetIdentity;
      }
      if (record(ref) && ["message", "session", "target-file"].includes(ref.type)) continue;
      const fields = ["type", "source", "text", "name", "offset", "sessionId", "entryId"];
      if (!record(ref) || ref.type !== "text" || ref.source !== "user" || Object.keys(ref).some(k => !fields.includes(k))
        || typeof ref.text !== "string" || !ref.text.trim() || ref.text.length > 262144
        || ("offset" in ref && (!Number.isSafeInteger(ref.offset) || ref.offset < 0))
        || ("name" in ref && !field(ref.name, 4096))
        || (("sessionId" in ref || "entryId" in ref) && ![ref.sessionId, ref.entryId].every(id =>
          field(id, 256) && id !== "." && id !== ".." && !/[\\/]/.test(id)))) {
        throw new Error(`Cannot preserve reference ${index} in ${owner}`);
      }
      ref.type = "message";
    }
  }

  function field(value, max) {
    return typeof value === "string" && value.trim() && value.length <= max && !/\p{Cc}/u.test(value);
  }
};
