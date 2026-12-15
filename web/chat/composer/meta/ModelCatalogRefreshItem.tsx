import { useTranslation } from "react-i18next";
import { Loader, Menu } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { useState } from "react";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import type { ChatActions } from "../../thread/chat-actions-types.ts";

type RefreshState = { status: "idle" | "running" } | { status: "partial" | "failed"; message: string };
type ModelCatalogRefreshItemProps = { actions: ChatActions };

/** Refreshes provider catalogs from the model menu, which stays open; providers that kept their stored list are named. */
export function ModelCatalogRefreshItem({ actions }: ModelCatalogRefreshItemProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<RefreshState>({ status: "idle" });
  const running = state.status === "running";
  const refresh = async () => {
    setState({ status: "running" });
    try {
      const warnings = await actions.refreshModelCatalog();
      setState(warnings.length ? { status: "partial", message: t("composer.catalog.partial", { warnings: warnings.join(t("composer.catalog.separator")) }) } : { status: "idle" });
    } catch (error) {
      setState({ status: "failed", message: t("composer.catalog.failed", { reason: error instanceof Error ? error.message : String(error) }) });
    }
  };
  return <>
    <Menu.Item data-action="refresh-model-catalog" data-state={state.status} aria-busy={running} closeMenuOnClick={false} disabled={running}
      leftSection={running ? <Loader size={14} color="gray" /> : <IconRefresh size={14} stroke={1.8} />} onClick={() => void refresh()}>{t("composer.catalog.refresh")}</Menu.Item>
    {"message" in state ? <InlineAlert color={state.status === "failed" ? "red" : "yellow"} role="status" mx={4} data-refresh-notice={state.status}>{state.message}</InlineAlert> : null}
  </>;
}
