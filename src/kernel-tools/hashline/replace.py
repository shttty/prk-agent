from .assemble_error import HashlineError
from .content.validate_text import _text
from .references.hash_line import _hash
from .replacements.plan_edit import plan_edit
from .replacements.run_edits import run_edits


def replace(ctx, hits, old, new, *, dry_run=False):
    """Turn complete, normalized search rows into ordinary hashline plans."""
    _text(old)
    _text(new)
    if not old or "\n" in old:
        raise ValueError("Literal old must be nonempty and cannot contain LF")
    files, skipped = {}, 0
    for hit in hits:
        path, number, text = hit["path"], hit["number"], hit["text"]
        count = text.count(old)
        if not count:
            skipped += 1
            continue
        hashes, operations, counts = files.setdefault(path, ({}, [], []))
        digest = _hash(path, text)
        if number in hashes:
            if hashes[number] != digest:
                raise HashlineError(f"Matched line changed during search: {path}:{number}; nothing written")
            continue
        hashes[number] = digest
        ref = (number, digest >> 52)
        updated = text.replace(old, new)
        # Supply an explicit empty row instead of edit()'s empty-payload deletion.
        if not updated or updated.endswith("\n"):
            updated += "\n"
        operations.append((ref, ref, None, updated))
        counts.append(count)
    plans = [plan_edit(ctx, path, operations, search_refs=hashes, replacements=sum(counts))
             for path, (hashes, operations, counts) in files.items()]
    return run_edits(ctx, plans, dry_run=dry_run, batch=True, skipped_lines=skipped)
