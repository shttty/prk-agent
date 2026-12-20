import { I18nLabel } from "flexlayout-react";
import { t } from "../../i18n/assemble-i18n.ts";

export function layoutLabel(key: string) {
  switch (key) {
    case I18nLabel.Move_Tabs:
    case I18nLabel.Move_Tabset: return t("stage.dock.move");
    case I18nLabel.Overflow_Menu_Tooltip: return t("stage.dock.more");
    case I18nLabel.Splitter: return t("stage.dock.resize");
    case I18nLabel.Error_rendering_component: return t("stage.dock.failed");
    case I18nLabel.Error_rendering_component_retry: return t("stage.dock.retry");
    default: return key;
  }
}
