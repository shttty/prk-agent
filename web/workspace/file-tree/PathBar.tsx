import { useTranslation } from "react-i18next";
import { useRef } from "react";
import { useState } from "react";
import { useLayoutEffect } from "react";
import { useElementWidth } from "../../shell/layout/use-element-width.ts";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import type { KeyboardEvent, MouseEvent } from "react";
type Crumb = { label: string; path: string };
type PathBarProps = { visible: boolean; items: Crumb[]; onGo: (path: string) => void; onJump: (typed: string) => Promise<boolean> };

// Folding middle segments into a menu needs the real overflow, so the crumb row is measured here (it only chooses which
// crumbs to render; nothing is positioned from the measurement). Clicking the current name or the empty space after the
// crumbs swaps them for a text field holding the whole path; Enter jumps to what is typed there.
export function PathBar({ visible, items, onGo, onJump }: PathBarProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const width = useElementWidth(box);
  const full = items.at(-1)?.path ?? "/";
  // A font swap can change the text width without resizing the row, in either direction.
  const [fontRevision, setFontRevision] = useState(0);
  const sig = `${width}|${fontRevision}|${full}`;
  const [fold, setFold] = useState({ sig, hidden: 0 });
  const hidden = fold.sig === sig ? fold.hidden : 0;
  // Only once every middle segment is folded may the current name itself ellipsize.
  const tight = hidden >= items.length - 2;
  useLayoutEffect(() => {
    if (!visible || editing || tight) return;
    const element = box.current;
    if (!element) return;
    const available = element.clientWidth;
    if (!available) return;
    if (element.scrollWidth > available + 1) setFold({ sig, hidden: hidden + 1 });
  }, [visible, editing, tight, sig, hidden]);
  useLayoutEffect(() => {
    if (editing || !width || document.fonts.status !== "loading") return;
    let current = true;
    void document.fonts.ready.then(() => { if (current) setFontRevision(value => value + 1); });
    return () => { current = false; };
  }, [editing, full, width]);
  const folded = items.slice(1, 1 + hidden);
  const shown: (Crumb | { fold: true; label?: undefined })[] = hidden && items[0] ? [items[0], { fold: true }, ...items.slice(1 + hidden)] : items;
  const last = items.length - 1;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") setEditing(false);
    if (event.key === "Enter" && !event.nativeEvent.isComposing) void onJump(event.currentTarget.value).then((done) => { if (done) setEditing(false); });
  };
  // Crumb buttons (and the folded-crumb menu, whose events bubble through the portal) navigate instead.
  const onClick = (event: MouseEvent<HTMLDivElement>) => { if (!(event.target instanceof Element && event.target.closest("button"))) setEditing(true); };
  // The crumbs stay mounted (hidden) while editing: their width observer is bound to this element.
  return <>{editing ? <input className="pi-files-path-input" aria-label={t("fileTree.path.label")} defaultValue={full} spellCheck={false} autoComplete="off" autoFocus
    onFocus={(event) => event.currentTarget.select()} onKeyDown={onKeyDown} onBlur={() => setEditing(false)} /> : null}
  <div className={`pi-files-crumbs${tight ? " is-tight" : ""}`} hidden={editing} ref={box} title={full} data-abs-path={full} onClick={onClick}>
    {shown.map((item, index) => {
      const sep = index > 0 && shown[index - 1]?.label !== "/" ? <span className="pi-files-sep" aria-hidden="true">/</span> : null;
      if (!("path" in item)) {
        return <span key="fold" className="pi-files-crumb-wrap">{sep}<Menu position="bottom-start" withinPortal>
          <Menu.Target><button type="button" className="pi-files-crumb" aria-label={t("fileTree.path.more")}>…</button></Menu.Target>
          <Menu.Dropdown>{folded.map((entry, at) => <Menu.Item key={at} onClick={() => onGo(entry.path)}>{entry.label}</Menu.Item>)}</Menu.Dropdown>
        </Menu></span>;
      }
      const current = item === items[last];
      return <span key={`${index}:${item.label}`} className="pi-files-crumb-wrap">{sep}{current
        ? <span className="pi-files-crumb is-current" aria-current="location">{item.label}</span>
        : <button type="button" className="pi-files-crumb" onClick={() => onGo(item.path)}>{item.label}</button>}</span>;
    })}
  </div></>;
}
