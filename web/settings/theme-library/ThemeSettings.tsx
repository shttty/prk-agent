import { useTranslation } from "react-i18next";
import type { ThemeDocument, ThemeEntry, ThemeImport, ThemeMode, ThemePreview } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useThemeLibrary } from "../../design-system/theme/use-theme-library.ts";
import { Alert, Button, DownloadTrigger, FileButton, Group, Stack, Text, Textarea, useComputedColorScheme, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { useEffect, useState } from "react";
import { defaultThemes, resolvedTokens } from "../../../shared/themes.ts";
import "./themes.css";
type ImportError = { message: string; key?: string };

const CONTRAST = new Map(Object.entries({
  "body": "theme.contrast.body",
  "secondary": "theme.contrast.secondary",
  "line-number": "theme.contrast.lineNumber",
  "comment": "theme.contrast.comment",
  "diff-add": "theme.contrast.diffAdd",
  "diff-add-number": "theme.contrast.diffAddNumber",
  "diff-add-syntax": "theme.contrast.diffAddSyntax",
  "diff-del": "theme.contrast.diffDel",
  "diff-del-number": "theme.contrast.diffDelNumber",
  "diff-del-syntax": "theme.contrast.diffDelSyntax",
} as const));
const MODES = [{ mode: "light", label: "theme.library.lightTheme" }, { mode: "dark", label: "theme.library.darkTheme" }] as const satisfies { mode: ThemeMode; label: string }[];
const SCHEMES = [{ value: "auto", label: "theme.library.auto" }, { value: "light", label: "theme.library.light" }, { value: "dark", label: "theme.library.dark" }] as const satisfies { value: MantineColorScheme; label: string }[];

export default function ThemeSettings({ api }: { api: PageApi }) {
  const { t } = useTranslation();
  const library = useThemeLibrary();
  if (!library) throw new Error("ThemeSettings renders inside the theme provider.");
  const { themes, ids, chosen, choose, refresh, error: loadError } = library;
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const mode = useComputedColorScheme("light");
  const current: ThemeEntry = chosen[mode];
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState<ThemePreview | null>(null);
  const [error, setError] = useState<ImportError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { void refresh(); }, [refresh]);
  const run = (action: () => Promise<void>) => { void attempt(action); };
  const attempt = async (action: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await action(); } catch (cause) { const failure = toFailure(cause); setError({ message: failure.message, key: failure.details?.key }); }
    finally { setBusy(false); }
  };
  const inspect = async (text: string) => {
    setPreview(null);
    let document: ThemeDocument;
    try { document = JSON.parse(text); } catch { throw new Error(t("theme.library.invalidJson")); }
    const reply: ThemePreview = await api.post("/themes/preview", { theme: document });
    setPreview(reply);
  };
  const save = () => run(async () => {
    if (!preview) return;
    const result: ThemeImport = await api.post("/themes/import", { theme: preview.theme });
    library.setThemes((entries) => [...entries, result.theme]);
    choose(result.theme.mode, result.theme.id); setColorScheme(result.theme.mode);
    setSource(""); setPreview(null);
  });
  const remove = () => run(async () => {
    const result: { themes: ThemeEntry[] } = await api.post("/themes/delete", { id: current.id, confirm: true });
    library.setThemes(result.themes);
    setConfirm(false);
    choose(current.mode, defaultThemes[current.mode].id);
  });
  const themeJson = () => {
    const { name, mode, tokens } = current;
    return `${JSON.stringify({ name, mode, tokens }, null, 2)}\n`;
  };
  const missing = MODES.some(({ mode: item }) => ids[item] !== chosen[item].id);
  return <section className="settings-section" id="theme-settings" data-section="theme" aria-busy={busy}>
    <h3 className="pi-settings-heading">{t("theme.library.heading")}</h3>
    <Stack gap="sm">
      <SettingsSelect id="settings-color-scheme" label={t("theme.library.scheme")} value={colorScheme} disabled={busy}
        onChange={(next) => { setColorScheme(SCHEMES.find((item) => item.value === next)?.value ?? "auto"); }} options={SCHEMES.map(({ value, label }) => ({ value, label: t(label) }))} />
      {MODES.map(({ mode: item, label }) => <SettingsSelect key={item} id={`settings-${item}-theme`} label={t(label)} value={chosen[item].id} disabled={busy}
        onChange={(next) => { setConfirm(false); choose(item, next); }}
        options={themes.filter((entry) => entry.mode === item).map((entry) => ({ value: entry.id, label: entry.builtin ? t("theme.library.builtin", { name: entry.name }) : entry.name }))} />)}
      <Group gap="xs" data-theme-target={current.id}>
        <DownloadTrigger data={themeJson} fileName={`${current.name}.json`} mimeType="application/json" onError={reportError}>
          {({ download }) => <Button id="theme-export" variant="default" size="compact-sm" onClick={download}>{t("theme.library.export", { name: current.name })}</Button>}
        </DownloadTrigger>
        {!current.builtin && <Button id="theme-delete" variant="subtle" color="gray" size="compact-sm" disabled={busy} onClick={() => setConfirm(true)}>{t("theme.library.remove", { name: current.name })}</Button>}
      </Group>
      {confirm && <Group id="theme-delete-confirmation" gap="xs"><Text size="sm">{t("theme.library.confirmation", { name: current.name })}</Text><Button id="theme-confirm-delete" color="red" size="compact-sm" disabled={busy} onClick={remove}>{t("theme.library.confirm")}</Button><Button id="theme-cancel-delete" variant="default" size="compact-sm" onClick={() => setConfirm(false)}>{t("theme.library.cancel")}</Button></Group>}
      {loadError && <Alert id="theme-load-error" color="red">{loadError}</Alert>}
      {missing && !loadError && <Text size="xs" c="dimmed" id="theme-unavailable">{t("theme.library.unavailable")}</Text>}
      <Textarea id="theme-json" label={t("theme.library.importLabel")} placeholder={t("theme.library.placeholder")} autosize minRows={3} maxRows={6} value={source} disabled={busy} onChange={(event) => { setSource(event.currentTarget.value); setPreview(null); setError(null); }} />
      <Group gap="xs">
        <FileButton accept="application/json,.json" onChange={(file) => file && run(async () => { const text = await file.text(); setSource(text); await inspect(text); })} inputProps={{ id: "theme-file" }}>
          {(props) => <Button {...props} id="theme-choose-file" disabled={busy} variant="default" size="compact-sm">{t("theme.library.choose")}</Button>}
        </FileButton>
        <Button id="theme-preview" variant="default" size="compact-sm" disabled={busy || !source.trim()} onClick={() => run(() => inspect(source))}>{t("theme.library.preview")}</Button>
      </Group>
      {error && <Alert id="theme-error" data-key={error.key} color="red" role="alert">{error.message}</Alert>}
      {preview && <>
        <div id="theme-preview-sample" className="pi-theme-preview" style={resolvedTokens(preview.theme)} data-mode={preview.theme.mode}>
          <strong>{preview.theme.name}</strong><p>{t("theme.library.body")}<span className="pi-theme-secondary">{t("theme.library.secondary")}</span></p>
          <pre><span className="pi-theme-comment">{t("theme.library.comment")}</span>{"\n"}<span className="pi-theme-keyword">return</span>{" 42"}</pre>
        </div>
        {preview.warnings.length > 0 && <Alert id="theme-aa-warnings" color="yellow" title={t("theme.library.contrast")}>
          <ul className="pi-theme-warnings">{preview.warnings.map(({ id, surface, ratio }) => {
            const key = CONTRAST.get(id);
            const label = surface ? t(id.startsWith("body-") ? "theme.contrast.bodySurface" : "theme.contrast.secondarySurface", { surface }) : key ? t(key) : id;
            return <li key={id} data-pair={id} data-ratio={ratio}>{t("theme.library.ratio", { label, ratio: ratio.toFixed(2) })}</li>;
          })}</ul>
        </Alert>}
        <Button id="theme-save" disabled={busy} onClick={save}>{t("theme.library.save")}</Button>
      </>}
    </Stack>
  </section>;
}
