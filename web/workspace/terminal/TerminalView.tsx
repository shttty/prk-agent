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
const STATUS_TEXT: Record<string, string> = { connecting: "正在连接终端…", disconnected: "终端连接已断开。", closed: "终端已结束。", failed: "终端已无法接回。" };

export function TerminalView({ api, sessionId, name, active, generation, onGeneration, onClosed, onQuote }: TerminalViewProps) {
  const { host, term, status, error, control, changeControl, clipboard, act, reopen, search } = useTerminalSession({ api, sessionId, name, active, generation, onGeneration, onClosed, onQuote });
  const writable = control === "human" || control === "mine";
  return <div className="pi-term-view" data-status={status} data-control={control === "human" ? null : control}>
    {control && control !== "human" && <Group px="xs" py={4} gap="xs" justify="space-between" wrap="nowrap">
      <Text size="xs" c="dimmed" role="status">{control === "mine" ? "你已接管" : control === "other" ? "其他窗口已接管" : "旁观模型终端"}</Text>
      <Button size="compact-xs" variant="default" data-action={control === "mine" ? "release-terminal" : "take-terminal"}
        disabled={control === "other"} onClick={() => changeControl(control === "model")}>{control === "mine" ? "交还给模型" : "接管"}</Button>
    </Group>}
    {status !== "connected" || error ? <InlineAlert color={error ? "red" : "gray"} role="status" m="xs" flex="none" data-terminal-status={error ? "error" : status}>{error || STATUS_TEXT[status] || ""}
      {status === "failed" ? <Button data-action="reopen-terminal" size="compact-xs" variant="default" ml="xs" onClick={reopen}>重新打开</Button> : null}</InlineAlert> : null}
    {clipboard.error ? <InlineAlert m="xs" flex="none" data-kind="clipboard-error" withCloseButton closeButtonLabel="关闭错误提示" onClose={clipboard.clearError}>{clipboard.error}</InlineAlert> : null}
    <div className="pi-term-host" ref={host} aria-label={`终端 ${name}`} />
    {search ? <TerminalSearch search={search.addon} term={term} host={host} onClose={search.close} /> : null}
    <TerminalMenu shell={name} menu={clipboard.menu} onClose={clipboard.closeMenu} onAction={act} quotable={Boolean(onQuote)} writable={writable} />
  </div>;
}
