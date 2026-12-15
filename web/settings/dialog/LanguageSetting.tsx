import { useState } from "react";
import { useTranslation } from "react-i18next";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { languageKey, languagePreference } from "../../i18n/language-preference.ts";
import { SettingsSelect } from "../select/SettingsSelect.tsx";

export function LanguageSetting() {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const save = (value: string) => {
    if (value === languagePreference) return;
    try {
      localStorage.setItem(languageKey, value);
    } catch {
      setFailed(true);
      return;
    }
    location.reload();
  };
  return <section className="settings-section" data-section="language">
    <SettingsSelect id="setting-language" label={t("language.preference.label")} value={languagePreference} onChange={save} options={[
      { value: "auto", label: t("language.preference.auto") },
      { value: "zh-CN", label: t("language.preference.chinese") },
      { value: "en", label: t("language.preference.english") },
    ]} />
    {failed ? <InlineAlert role="alert" size="xs">{t("language.preference.failed")}</InlineAlert> : null}
  </section>;
}
