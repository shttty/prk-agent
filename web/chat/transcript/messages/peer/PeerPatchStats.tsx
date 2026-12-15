import { Fragment } from "react";

/** Git --stat owns path truncation, padding and localization. Keep each character in place. */
export function PeerPatchStats({ stats }: { stats: string }) {
  return <pre className="pi-peer-patch-stats">{stats.split(/(?<=\n)/).map((line, index) => {
    const bar = line.lastIndexOf(" | ");
    // eslint-disable-next-line no-restricted-syntax -- Parse full-width punctuation in patch stats.
    const parts = bar < 0 ? line.split(/(\d+[^,，()\n]*\([+-]\))/) : line.slice(bar).split(/(\++|-+)(?=[+-]*\s*$)/);
    return <Fragment key={index}>
      {bar >= 0 ? <span className="pi-peer-path">{line.slice(0, bar)}</span> : null}
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const added = part.startsWith("+") || part.endsWith("(+)");
        return <span key={i} className={added ? "pi-peer-add" : "pi-peer-del"}>{part}</span>;
      })}
    </Fragment>;
  })}</pre>;
}
