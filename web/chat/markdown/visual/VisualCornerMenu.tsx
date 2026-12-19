import { useTranslation } from "react-i18next";
import { useState, type SyntheticEvent } from "react";
import { Menu } from "../../../design-system/overlay/Menu.tsx";
import { IconCode, IconCopy } from "@tabler/icons-react";
import { copyLiteral } from "../../clipboard/copy-literal.ts";

type VisualCornerMenuProps = {
  code: string;
  onViewSource: () => void;
};

function stopBubble(event: SyntheticEvent): void {
  event.stopPropagation();
}

/** Subtle top-right folded-corner trigger with a 2-item action menu shared across desktop and phone. */
export function VisualCornerMenu({ code, onViewSource }: VisualCornerMenuProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);

  return (
    <div className="pi-visual-corner" onClick={stopBubble} onPointerDown={stopBubble}>
      <Menu
        opened={opened}
        onChange={setOpened}
        position="bottom-end"
        offset={4}
        shadow="md"
        withinPortal
      >
        <Menu.Target>
          <button
            type="button"
            className="pi-visual-corner-trigger"
            data-action="visual-corner-menu"
            aria-label={t("markdown.corner.more")}
            title={t("markdown.corner.hint")}
          >
            <span className="pi-visual-corner-fold" aria-hidden="true" />
          </button>
        </Menu.Target>
        <Menu.Dropdown className="pi-visual-corner-dropdown" onClick={stopBubble}>
          <Menu.Item
            data-action="view-visual-source"
            leftSection={<IconCode size={14} stroke={1.8} />}
            onClick={onViewSource}
          >
            {t("markdown.corner.source")}
          </Menu.Item>
          <Menu.Item
            data-action="copy-visual-code"
            leftSection={<IconCopy size={14} stroke={1.8} />}
            onClick={() => void copyLiteral(code)}
          >
            {t("markdown.corner.copy")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
}
