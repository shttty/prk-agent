import { useTranslation } from "react-i18next";
type ProviderPolicyItem = { code: string; providerId: string; operation: string; path?: string; source?: string; error: string };

import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
/** One structured provider ownership diagnostic (`ProviderPolicyError`, docs/wire/native.md). */
export function ProviderPolicyAlert({ item }: { item: ProviderPolicyItem }) {
  const { t } = useTranslation();
  return <InlineAlert data-field="provider-error" data-code={item.code} data-provider-id={item.providerId} data-operation={item.operation} data-path={item.path} data-source={item.source}>{t("providerAuth.policy.error", { providerId: item.providerId, operation: item.operation, error: item.error })}{item.path ? ` · ${item.path}` : ""}</InlineAlert>;
}
