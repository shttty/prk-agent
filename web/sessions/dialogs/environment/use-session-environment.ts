import { t } from "../../../i18n/assemble-i18n.ts";
import { useState } from "react";
import { EMPTY_DIRECTORY } from "../../../instances/directory-picker/empty-directory.ts";
import { useRef } from "react";
import { useEffect } from "react";
import { browseDirectory } from "../../../instances/directory-picker/browse-directory.ts";
import { isAbsolutePath } from "../../../instances/directory-picker/is-absolute-path.ts";
import type { ConfigurationIssue, EditableExecutionTarget } from "../../../../src/gateway/wire/web-types.ts";
import type { DirectoryState } from "../../../instances/directory-picker/directory-types.ts";
import type { SessionRow } from "../../../workbench/store/store-types.ts";
import type { WorkbenchActions } from "../../workbench-actions-types.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.js";
import type { WorkbenchState } from "../../../workbench/store/store-types.ts";
/** The chosen instance's stored config, the session's working directory and the directory picker for Create/Retarget. */
type SessionEnvironmentOptions = { create?: boolean; optional?: boolean; preferredCwd?: string | null; sessionRow?: Pick<SessionRow, "target" | "cwd">; setLabel?: (label: string) => void };

export function useSessionEnvironment(actions: WorkbenchActions, targetName: string, { create = false, optional = false, preferredCwd, sessionRow, setLabel }: SessionEnvironmentOptions) {
  const [targetConfig, setTargetConfig] = useState<EditableExecutionTarget | null>(null);
  const [cwd, setCwd] = useState("");
  const [loading, setLoading] = useState(create && Boolean(targetName));
  const [error, setError] = useState("");
  const [directory, setDirectory] = useState<DirectoryState>(EMPTY_DIRECTORY);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const configurationIssue: ConfigurationIssue | undefined = useWorkbench((state: WorkbenchState) => state.targets.find((item) => item.id === targetName)?.configurationIssue);
  const requestRef = useRef(0);
  const browseSerial = useRef(0);
  const mountedRef = useRef(true);
  const preferredCwdRef = useRef(preferredCwd);
  preferredCwdRef.current = preferredCwd;
  useEffect(() => () => {
    mountedRef.current = false;
    requestRef.current += 1;
    browseSerial.current += 1;
  }, []);
  useEffect(() => {
    const request = ++requestRef.current;
    browseSerial.current += 1;
    if (!targetName) {
      if (create || optional) setLoading(false);
      if (optional) {
        setError("");
        setTargetConfig(null);
        setCwd("");
        setDirectory(EMPTY_DIRECTORY);
        setDirectoryOpen(false);
      } else {
        setError(create ? t("sessionDialogs.useSessionEnvironment.missing") : t("sessionDialogs.useSessionEnvironment.empty"));
      }
      return undefined;
    }
    setLoading(true);
    setError("");
    setTargetConfig(null);
    if (create) {
      setLabel?.("");
      setCwd("");
      setDirectory(EMPTY_DIRECTORY);
      setDirectoryOpen(false);
    }
    actions.getTarget(targetName).then((config: EditableExecutionTarget) => {
      if (request !== requestRef.current) return;
      // Moving a session starts from its own cwd while it stays on its instance; otherwise from the instance's.
      const sameTarget = !create && targetName === sessionRow?.target;
      const preferred = preferredCwdRef.current;
      const nextCwd = sameTarget && sessionRow?.cwd.trim()
        ? sessionRow.cwd.trim()
        : preferred === null
          ? ""
          : preferred?.trim() || config.cwd?.trim() || "";
      setTargetConfig(config);
      setCwd(nextCwd);
      setDirectory(EMPTY_DIRECTORY);
    }).catch((cause: unknown) => {
      if (request === requestRef.current) setError(cause instanceof Error ? cause.message : t("sessionDialogs.useSessionEnvironment.failed"));
    }).finally(() => {
      if (request === requestRef.current) setLoading(false);
    });
    return () => { requestRef.current += 1; };
  }, [actions, targetName, create, optional, setLabel, sessionRow?.target, sessionRow?.cwd]);
  const local = targetConfig?.local === true;
  const sshCommand = targetConfig?.sshCommand ?? "";
  async function browse(path: string) {
    if (!local && !sshCommand.trim()) {
      setDirectory((current) => ({ ...current, error: t("sessionDialogs.useSessionEnvironment.command") }));
      return;
    }
    await browseDirectory(actions, { local, ...(local ? {} : { sshCommand }) }, path, setDirectory, mountedRef, browseSerial);
  }
  // The picker starts in the current cwd.
  async function openDirectory() {
    setDirectoryOpen(true);
    const start = isAbsolutePath(cwd) ? cwd : targetConfig?.cwd?.trim() ?? "";
    if (!isAbsolutePath(start)) {
      setDirectory({ ...EMPTY_DIRECTORY, error: t("sessionDialogs.useSessionEnvironment.directory") });
      return;
    }
    await browse(start);
  }
  return { targetConfig, configurationIssue, cwd, setCwd, loading, error, setError, directory, directoryOpen, setDirectoryOpen, browse, openDirectory, mountedRef };
}
