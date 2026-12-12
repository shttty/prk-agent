import type { ThemeDocument, ThemeEntry, ThemeImport, ThemeMode, ThemePreview } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useThemeLibrary } from "../../design-system/theme/use-theme-library.ts";
import { Alert, Button, FileButton, Group, Stack, Text, Textarea, useComputedColorScheme, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { useEffect, useState } from "react";
import { defaultThemes, resolvedTokens } from "../../../shared/themes.ts";
import "./themes.css";
type ImportError = { message: string; key?: string };

const MODES: { mode: ThemeMode; label: string }[] = [{ mode: "light", label: "浅色主题" }, { mode: "dark", label: "深色主题" }];
const SCHEMES: { value: MantineColorScheme; label: string }[] = [{ value: "auto", label: "跟随系统" }, { value: "light", label: "浅色" }, { value: "dark", label: "深色" }];

export default function ThemeSettings({ api }: { api: PageApi }) {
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
    try { document = JSON.parse(text); } catch { throw new Error("JSON 格式无效。"); }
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
  const download = () => {
    const { name, mode: themeMode, tokens } = current;
    const url = URL.createObjectURL(new Blob([`${JSON.stringify({ name, mode: themeMode, tokens }, null, 2)}\n`], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = `${name}.json`; link.click(); URL.revokeObjectURL(url);
  };
  const missing = MODES.some(({ mode: item }) => ids[item] !== chosen[item].id);
  return <section className="settings-section" id="theme-settings" data-section="theme" aria-busy={busy}>
    <h3 className="pi-settings-heading">主题</h3>
    <Stack gap="sm">
      <SettingsSelect id="settings-color-scheme" label="外观模式" value={colorScheme} disabled={busy}
        onChange={(next) => { setColorScheme(SCHEMES.find((item) => item.value === next)?.value ?? "auto"); }} options={SCHEMES} />
      {MODES.map(({ mode: item, label }) => <SettingsSelect key={item} id={`settings-${item}-theme`} label={label} value={chosen[item].id} disabled={busy}
        onChange={(next) => { setConfirm(false); choose(item, next); }}
        options={themes.filter((entry) => entry.mode === item).map((entry) => ({ value: entry.id, label: `${entry.name}${entry.builtin ? " · 内置" : ""}` }))} />)}
      <Group gap="xs" data-theme-target={current.id}>
        <Button id="theme-export" variant="default" size="compact-sm" onClick={download}>导出「{current.name}」</Button>
        {!current.builtin && <Button id="theme-delete" variant="subtle" color="gray" size="compact-sm" disabled={busy} onClick={() => setConfirm(true)}>删除「{current.name}」</Button>}
      </Group>
      {confirm && <Group id="theme-delete-confirmation" gap="xs"><Text size="sm">删除「{current.name}」？</Text><Button id="theme-confirm-delete" color="red" size="compact-sm" disabled={busy} onClick={remove}>删除</Button><Button id="theme-cancel-delete" variant="default" size="compact-sm" onClick={() => setConfirm(false)}>取消</Button></Group>}
      {loadError && <Alert id="theme-load-error" color="red">{loadError}</Alert>}
      {missing && !loadError && <Text size="xs" c="dimmed" id="theme-unavailable">所选主题尚未加载或已被删除，暂用内置主题。</Text>}
      <Textarea id="theme-json" label="导入主题" placeholder="先粘贴主题 JSON 或选择文件" autosize minRows={3} maxRows={6} value={source} disabled={busy} onChange={(event) => { setSource(event.currentTarget.value); setPreview(null); setError(null); }} />
      <Group gap="xs">
        <FileButton accept="application/json,.json" onChange={(file) => file && run(async () => { const text = await file.text(); setSource(text); await inspect(text); })} inputProps={{ id: "theme-file" }}>
          {(props) => <Button {...props} id="theme-choose-file" disabled={busy} variant="default" size="compact-sm">选择文件</Button>}
        </FileButton>
        <Button id="theme-preview" variant="default" size="compact-sm" disabled={busy || !source.trim()} onClick={() => run(() => inspect(source))}>预览</Button>
      </Group>
      {error && <Alert id="theme-error" data-key={error.key} color="red" role="alert">{error.message}</Alert>}
      {preview && <>
        <div id="theme-preview-sample" className="pi-theme-preview" style={resolvedTokens(preview.theme)} data-mode={preview.theme.mode}>
          <strong>{preview.theme.name}</strong><p>正文文字 <span className="pi-theme-secondary">次要文字</span></p>
          <pre><span className="pi-theme-comment"># 注释</span>{"\n"}<span className="pi-theme-keyword">return</span>{" 42"}</pre>
        </div>
        {preview.warnings.length > 0 && <Alert id="theme-aa-warnings" color="yellow" title="以下对比度低于 AA 4.5，可继续使用">
          <ul className="pi-theme-warnings">{preview.warnings.map((warning) => <li key={warning.id} data-pair={warning.id} data-ratio={warning.ratio}>{warning.label}：{warning.ratio.toFixed(2)}</li>)}</ul>
        </Alert>}
        <Button id="theme-save" disabled={busy} onClick={save}>保存并选用</Button>
      </>}
    </Stack>
  </section>;
}
