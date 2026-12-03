import { SettingsManager } from "@earendil-works/pi-coding-agent";
import { dirname } from "node:path";

export function openModelDefaults(agentDir: string): SettingsManager {
  const settings = SettingsManager.create(dirname(agentDir), agentDir, { projectTrusted: false });
  const [failure] = settings.drainErrors();
  if (failure) throw failure.error;
  return settings;
}
