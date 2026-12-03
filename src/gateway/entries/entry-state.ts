import type { EntryMessage, EntryRecord } from "../../../shared/entry-bindings/entry-types.ts";

export type EntryDelivery = (message: EntryMessage) => boolean;

export interface EntryState {
  path: string;
  records: Map<string, EntryRecord>;
  online: Map<string, EntryDelivery>;
}
