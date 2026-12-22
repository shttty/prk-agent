import { useTranslation } from "react-i18next";
import { Text } from "@mantine/core";
import { Stack } from "@mantine/core";
import { Group } from "@mantine/core";
import { nativeCodeText } from "../../workbench/payloads/native-code-text.ts";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { NativeCatalog } from "../../../src/gateway/wire/web-types.ts";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";
export function SessionResources() {
  const { t } = useTranslation();
  const catalog: NativeCatalog | null | undefined = useWorkbench((state: WorkbenchState) => state.session.nativeCatalog?.value);
  const resources = catalog?.resources ?? [];
  if (!resources.length) return null;
  return <section className="session-section" aria-label={t("sessionDetails.sessionResources.label")}>
    <Text className="session-section-title">{t("sessionDetails.sessionResources.title")}</Text>
    <Stack gap={6}>
      {resources.map((resource, index) => {
        const providers = resource.providers ?? [];
        const state = resource.loaded ? t("sessionDetails.sessionResources.loaded") : resource.disabled ? t("sessionDetails.sessionResources.disabled") : t("sessionDetails.sessionResources.unloaded");
        return <Group key={`${resource.type || "resource"}-${resource.name || ""}-${index}`} gap={8} wrap="nowrap" data-resource-type={resource.type} data-resource-name={resource.name} data-resource-code={resource.code} data-resource-providers={providers.join(",") || undefined}>
          <StatusDot tone={resource.loaded ? "ok" : resource.disabled ? "idle" : "error"} size={7} />
          <Text size="xs">{resource.name || resource.type}: {state}{providers.length ? t("sessionDetails.sessionResources.providers", { providers: providers.join(", ") }) : ""}{resource.code ? t("sessionDetails.sessionResources.reason", { reason: nativeCodeText(resource.code, resource.params) }) : ""}</Text>
        </Group>;
      })}
    </Stack>
  </section>;
}

