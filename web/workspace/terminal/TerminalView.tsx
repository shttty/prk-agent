import { useMediaQuery } from "@mantine/hooks";
import { TerminalTouchActions } from "./context-menu/TerminalTouchActions.tsx";
import { useTranslation } from "react-i18next";
import type { PageApi } from "../../shell/page/page-types.ts";
import { Button, Group, Text } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { useTerminalSession } from "./use-terminal-session.ts";
import { TerminalMenu } from "./context-menu/TerminalMenu.tsx";
import { TerminalSearch } from "./search/TerminalSearch.tsx";
import "@xterm/xterm/css/xterm.css";
import "./terminal.css";
type TerminalViewProps = {
  api: PageApi; sessionId: string; name: string; active: boolean; generation?: string;
  onGeneration: (generation: string, cleanup?: string) => void; onClosed: (name: string) => void; onQuote?: (text: string) => void;
};

/** One shell: xterm over its WebSocket, filling the dock panel it lives in. `active`: the tab is the shown one. `generation`
 * and `onGeneration`: see useTerminalSession. A shell whose connection ended for good (`failed`) offers an explicit reopen.
 * `onQuote(text)`: the menu's 引用到输入框 target (absent: no such item). */
const STATUS_TEXT = { connecting: "terminal.view.connecting", disconnected: "terminal.view.disconnected", closed: "terminal.view.closed", failed: "terminal.view.failed" } as const;
const statusKeys: Record<string, (typeof STATUS_TEXT)[keyof typeof STATUS_TEXT]> = STATUS_TEXT;

export function TerminalView({ api, sessionId, name, active, generation, onGeneration, onClosed, onQuote }: TerminalViewProps) {
  const { t } = useTranslation();
  const touch = useMediaQuery("(hover: none)");
  const { host, term, status, error, control, changeControl, clipboard, act, reopen, search } = useTerminalSession({ api, sessionId, name, active, generation, onGeneration, onClosed, onQuote });
  const key = statusKeys[status];
  const writable = control === "human" || control === "mine";
  return <div className="pi-term-view" data-status={status} data-control={control === "human" ? null : control}>
    {control && control !== "human" && <Group px="xs" py={4} gap="xs" justify="space-between" wrap="nowrap">
      <Text size="xs" c="dimmed" role="status">{control === "mine" ? t("terminal.view.mine") : control === "other" ? t("terminal.view.other") : t("terminal.view.watching")}</Text>
      <Button size="compact-xs" variant="default" data-action={control === "mine" ? "release-terminal" : "take-terminal"}
        disabled={control === "other"} onClick={() => changeControl(control === "model")}>{control === "mine" ? t("terminal.view.release") : t("terminal.view.take")}</Button>
    </Group>}
    {status !== "connected" || error ? <InlineAlert color={error ? "red" : "gray"} role="status" m="xs" flex="none" data-terminal-status={error ? "error" : status}>{error || (key ? t(key) : "")}
      {status === "failed" ? <Button data-action="reopen-terminal" size="compact-xs" variant="default" ml="xs" onClick={reopen}>{t("terminal.view.reopen")}</Button> : null}</InlineAlert> : null}
    {clipboard.error ? <InlineAlert m="xs" flex="none" data-kind="clipboard-error" withCloseButton closeButtonLabel={t("terminal.view.closeError")} onClose={clipboard.clearError}>{clipboard.error}</InlineAlert> : null}
    <div className="pi-term-host" ref={host} aria-label={t("terminal.view.label", { name })} />
    {touch && status === "connected" && <TerminalTouchActions host={host} term={term} writable={writable} act={clipboard.act} />}
    {search ? <TerminalSearch search={search.addon} term={term} host={host} onClose={search.close} /> : null}
    <TerminalMenu shell={name} menu={clipboard.menu} onClose={clipboard.closeMenu} onAction={act} quotable={Boolean(onQuote)} writable={writable} />
  </div>;
}
