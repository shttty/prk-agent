import type { ComponentProps, ReactNode } from "react";
import type { DirEntry } from "../file-paths/path-types.ts";
import { isDir } from "../file-paths/is-dir.ts";
import { entryIcon } from "./entry-icon.ts";
import "./entry-row.css";
type EntryRowProps = ComponentProps<"button"> & { entry: DirEntry; active?: boolean; meta?: ReactNode };

/** One file or folder row: type icon, name, optional second line, current-file highlight. A long name keeps its end
 * (often the extension or a date) and ellipsizes the middle. Extra button attributes (data-*, aria-label, disabled) pass through. */
export function EntryRow({ entry, active = false, meta, onClick, ...button }: EntryRowProps) {
  const Icon = entryIcon(entry);
  const chars = Array.from(entry.name);
  const cut = chars.length - Math.min(9, Math.floor(chars.length / 3));
  return <button type="button" {...button} className={`pi-files-row${active ? " is-active" : ""}${meta ? " has-meta" : ""}`} onClick={onClick}>
    <Icon size={15} stroke={1.6} aria-hidden="true" className={isDir(entry) ? "pi-files-icon is-dir" : entry.dangling ? "pi-files-icon is-dangling" : "pi-files-icon"} />
    <span className="pi-files-text">
      <span className="pi-files-name" title={entry.path}>
        <span className="pi-files-name-head">{chars.slice(0, cut).join("")}</span><span className="pi-files-name-tail">{chars.slice(cut).join("")}</span>
      </span>
      {meta}
    </span>
  </button>;
}
