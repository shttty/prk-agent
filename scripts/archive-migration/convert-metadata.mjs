import { latestArchivedState } from "../../src/sessions/history/archive/read-archive-state.ts";
import { latestRetarget } from "../../src/sessions/history/binding/read-target-selection.ts";
import { ARCHIVED_STATE_TYPE, LEGACY_TRASH_TYPE, SESSION_RETARGET_TYPE } from "../../src/sessions/history/history-protocol.ts";
import { isRecord } from "../../src/sessions/history/metadata/is-history-metadata-record.ts";
import { readNativeSettings } from "../../src/sessions/history/read-native-settings.ts";
import { historyView } from "./history-view.mjs";

export function convertMetadata(entry, header, limits) {
  if (entry.type !== "custom") return entry;
  const { customType, data } = entry;
  if (customType === SESSION_RETARGET_TYPE) {
    if (data?.version === 1) throw new Error("Legacy retarget; complete scripts/migrate-pienv.mjs first");
    latestRetarget([entry], limits);
  }
  if (customType === LEGACY_TRASH_TYPE) {
    if (!isRecord(data) || Object.hasOwn(data, "archived")) throw new Error("Invalid legacy archive metadata");
    const { trashed, ...rest } = data;
    entry = { ...entry, customType: ARCHIVED_STATE_TYPE, data: { ...rest, archived: trashed } };
  }
  if (entry.customType === ARCHIVED_STATE_TYPE) latestArchivedState([entry], limits);
  if (customType === "gateway-native-session-state") {
    if (isRecord(data) && Object.hasOwn(data, "kernelLanguage")) {
      const { kernelLanguage: retired, ...settings } = data;
      entry = { ...entry, data: settings };
    }
    readNativeSettings(historyView(header, [entry]), limits);
  }
  return entry;
}
