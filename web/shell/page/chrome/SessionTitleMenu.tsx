import { Flex, UnstyledButton } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { AnsiText } from "../../../chat/ansi/AnsiText.tsx";
import { sessionTitle } from "../../../sessions/session-title.ts";
import { SessionMenu } from "../../../sessions/sidebar/SessionMenu.tsx";
import type { SessionAction } from "../../../sessions/sidebar/sidebar-types.ts";
import { useRowContext } from "../../../sessions/sidebar/use-row-context.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { SelectedRow } from "../../../workbench/store/store-types.ts";
import type { PageActions } from "../page-types.ts";

type SessionTitleMenuProps = { mobile: boolean; actions: PageActions; sessionRow: SelectedRow; onSessionAction: SessionAction };

export function SessionTitleMenu({ mobile, actions, sessionRow, onSessionAction }: SessionTitleMenuProps) {
  const rows = useRowContext(actions);
  const pluginTitle = useWorkbench(state => state.session.extensionUi?.title);
  const title = pluginTitle || sessionTitle(sessionRow);
  const name = <strong><AnsiText text={title} /></strong>;
  if (!sessionRow.state) return name;
  return <SessionMenu sheet={mobile} sessionRow={sessionRow} rows={rows} onSessionAction={onSessionAction} target={
    <Flex component={UnstyledButton} className="pi-title-menu" align="center" miw={0} gap={mobile ? "var(--heading-gap,6px)" : 6} data-action="heading-menu" title={title}>
      {name}<IconChevronDown size={15} stroke={mobile ? 1.58 : 1.6} aria-hidden="true" />
    </Flex>
  } />;
}
