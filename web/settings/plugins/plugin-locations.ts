import { t } from "../../i18n/assemble-i18n.ts";
import type { PluginLocation } from "./plugin-types.ts";

// `PluginLocation` choices (docs/wire/plugin-config.md#pi-packages). New installs default to the Gateway; the session
// host is for plugins that must work on the target's files, processes or environment.
export const pluginLocations = (): { value: PluginLocation; label: string }[] => [{ value: "gateway", label: "Gateway" }, { value: "host", label: t("plugins.location.host") }];
export const DEFAULT_PLUGIN_LOCATION: PluginLocation = "gateway";
