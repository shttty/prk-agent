import { useState } from "react";
import { buildLogin } from "./build-login.ts";

export function useSshDraft(stored: string | undefined, configured: boolean) {
  const [rows, setRows] = useState([{ host: "", port: "" }]);
  const [proxy, setProxy] = useState(false);
  const [advanced, setAdvanced] = useState(Boolean(stored));
  const [manual, setManual] = useState(stored || null);
  const generated = buildLogin(rows, proxy);
  const custom = manual !== null && manual !== generated.command;
  const command = advanced && manual !== null ? manual : generated.command;
  const error = advanced ? undefined : generated.error;
  const missing = !command.trim() && (configured || manual !== null || Boolean(generated.error));
  return { rows, setRows, proxy, setProxy, advanced, setAdvanced, manual, setManual, generated,
    custom, command, error, missing, blocked: missing || Boolean(error) };
}

export type SshDraft = ReturnType<typeof useSshDraft>;
