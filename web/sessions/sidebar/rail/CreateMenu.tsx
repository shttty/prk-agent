import { useState } from "react";
import { ActionIcon, Menu } from "@mantine/core";
import { IconFolderPlus, IconMessagePlus, IconPlugConnected, IconPlus } from "@tabler/icons-react";

type CreateMenuProps = {
  mobile?: boolean;
  creating: boolean;
  onCreate: () => void;
  onCreateProject: () => void;
  onAddTarget: () => void;
};

/** Left rail / phone bar `+` button: desktop opens a hover menu while clicking `+` directly starts a session; phone opens the same menu on tap. */
export function CreateMenu({ mobile = false, creating, onCreate, onCreateProject, onAddTarget }: CreateMenuProps) {
  const [opened, setOpened] = useState(false);
  const triggerProps = mobile
    ? { position: "bottom-end" as const, offset: 6, trigger: "click" as const }
    : {
      position: "right-start" as const,
      offset: 8,
      trigger: "hover" as const,
      openDelay: 0,
      closeDelay: 180,
      trapFocus: false,
      returnFocus: false,
      withInitialFocusPlaceholder: false,
    };
  return (
    <Menu id="create-session" {...triggerProps} opened={opened} onChange={setOpened} withinPortal width={152}>
      <Menu.Target>
        <ActionIcon
          id="create-session"
          className="management-primary-action"
          variant="default"
          size={mobile ? 36 : 32}
          aria-label={mobile ? "新建会话、项目或连接新实例" : "新建会话"}
          disabled={creating}
          onClick={mobile ? undefined : () => { setOpened(false); onCreate(); }}
        >
          <IconPlus size={mobile ? 19 : 18} stroke={1.75} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="management-create-menu" data-menu="create">
        <Menu.Item data-action="create-session" leftSection={<IconMessagePlus size={14} />} disabled={creating} onClick={() => { setOpened(false); onCreate(); }}>
          新建会话
        </Menu.Item>
        <Menu.Item data-action="create-project" leftSection={<IconFolderPlus size={14} />} onClick={() => { setOpened(false); onCreateProject(); }}>
          新建项目
        </Menu.Item>
        <Menu.Item data-action="add-target" leftSection={<IconPlugConnected size={14} />} onClick={() => { setOpened(false); onAddTarget(); }}>
          连接新实例
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
