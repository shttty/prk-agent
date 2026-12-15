import { useTranslation } from "react-i18next";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
/** Says why the model select is empty when the model catalog failed to load; sits under the composer. */
export function ModelCatalogAlert() {
  const { t } = useTranslation();
  const error = useWorkbench((state) => state.modelCatalog?.error);
  return error ? <InlineAlert color="yellow" role="status" className="pi-model-error">{t("composer.catalog.alert", { error })}</InlineAlert> : null;
}
