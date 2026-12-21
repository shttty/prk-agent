import { $getState, $setState, createState, DecoratorNode } from "lexical";
import type { ReactNode } from "react";
import type { StoredAttachment, StoredReference } from "../composer-types.ts";
import { sanitizeAttachments } from "../../../workbench/session-storage/sanitizing/sanitize-attachments.ts";
import { sanitizeReferences } from "../../../workbench/session-storage/sanitizing/sanitize-references.ts";
import { TaskObject } from "./TaskObject.tsx";

type Value = StoredAttachment | StoredReference;
const object = createState("object", { parse: (value): Value | undefined => sanitizeAttachments([value])[0] ?? sanitizeReferences([value])[0] });

/** The card is one atomic position. Its submitted value participates in Lexical history. */
export class TaskObjectNode extends DecoratorNode<ReactNode> {
  $config() { return this.config("task-object", { extends: DecoratorNode, stateConfigs: [object] }); }
  static create(value: Value) { return $setState(new TaskObjectNode(), object, value); }
  get value() { return $getState(this, object); }
  get railOnly() {
    const value = this.value;
    return value !== undefined && !("id" in value) && value.text !== undefined;
  }
  isInline() { return true; }
  createDOM() {
    const host = document.createElement("span");
    host.hidden = this.railOnly;
    return host;
  }
  updateDOM() { return false; }
  decorate() { return this.value ? <TaskObject nodeKey={this.getKey()} value={this.value} /> : null; }
}
