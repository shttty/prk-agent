import hashlib
from types import SimpleNamespace
from .assemble_edit import assemble_edit
from .build_native_edits import _native_edits
from .reject_edit import refuse
from ..alignment.align_references import align_references
from ..assemble_error import HashlineError
from ..hashline_limits import _CHUNK
from ..content.load_edit_file import _load
from ..content.split_lines import _split
from ..content.strip_line_ending import _logical
from ..references.hash_current_line import current_hash


def plan_edit(ctx, path, parsed, search_refs=None, *, replacements=0):
    published = ctx.shown.get(path, {})
    previous = published if search_refs is None else search_refs
    if not previous:
        raise HashlineError("No displayed references for this file; read it first")
    with open(path, "rb") as stream:
        bom, lines = _load(stream)

    edit_ctx = assemble_edit(ctx, path, lines, previous)

    required = set()
    for first, last, _, _ in parsed:
        for number, suffix in (first, last):
            if number not in previous:
                refuse(edit_ctx, "Unknown or unread reference", number)
            if previous[number] >> 52 != suffix:
                refuse(edit_ctx, "Reference hash belongs to different content or file", number)
        start, end = first[0], last[0]
        if end - start + 1 > len(previous):
            refuse(edit_ctx, "Replace range contains unread lines", start)
        for number in range(start, end + 1):
            if number not in previous:
                refuse(edit_ctx, "Replace range contains unread lines", number)
            required.add(number)
    if search_refs is None:
        mapping, moved, aligned_windows = align_references(edit_ctx, required)
    else:
        for number in sorted(required):
            if current_hash(edit_ctx, number) != previous[number]:
                refuse(edit_ctx, "Matched line changed since search", number)
        mapping, moved, aligned_windows = {number: number for number in required}, set(), []
    prepared = []
    for first, last, insert, text in parsed:
        old_start, old_end = first[0], last[0]
        start, end = mapping[old_start] - 1, mapping[old_end]
        if any(mapping[number] != start + number - old_start + 1
               for number in range(old_start, old_end + 1)):
            refuse(edit_ctx, "Replace range contains changed or inserted interior lines", old_start)
        if insert:
            start += insert == "after"
            end = start
        prepared.append((start, end, text))
    prepared.sort(key=lambda item: (item[0], item[1]))
    for (a, b, _), (c, d, _) in zip(prepared, prepared[1:]):
        if c < b or a == b == c == d:
            refuse(edit_ctx, "Edit operations overlap", c + 1)
    translated = {number: digest for number, digest in published.items()
                  if number not in moved and current_hash(edit_ctx, number) == digest}
    for aligned in aligned_windows:
        for number, target in aligned.items():
            translated[target] = previous[number]
    newline = next(("\r\n" if line.endswith("\r\n") else "\n" for line in lines if line.endswith("\n")), "\n")
    final_newline = lines[-1].endswith("\n")
    updated, spans, cursor = [], [], 0
    for start, end, text in prepared:
        updated.extend(lines[cursor:start])
        replacement = [] if text == "" and start != end else [
            _logical(line) + newline for line in _split(text)]
        new_start = len(updated)
        updated.extend(replacement)
        spans.append((start, end, new_start, len(updated)))
        cursor = end
    updated.extend(lines[cursor:])
    if not updated:
        updated = [""]
        start, end, new_start, _ = spans[-1]
        spans[-1] = (start, end, new_start, 1)
    else:
        for index in range(len(updated) - 1):
            if not updated[index].endswith("\n"):
                updated[index] += newline
        if not final_newline:
            generated = any(start <= len(updated) - 1 < end for _, _, start, end in spans)
            if generated and updated[-1].endswith("\n"):
                # Remove the separator we added, not a payload's bare EOF CR.
                updated[-1] = updated[-1][:-len(newline)]
            elif updated[-1].endswith("\n"):
                # A trailing deletion exposed an unchanged row as the new EOF.
                updated[-1] = _logical(updated[-1])
                first_trailing = next(i for i, (_, _, start, _) in enumerate(spans) if start == len(updated))
                start, end, new_start, new_end = spans[first_trailing]
                spans[first_trailing] = (start - 1, end, new_start - 1, new_end)
    digest = hashlib.sha256(bom)
    for line in updated:
        for start in range(0, len(line), _CHUNK):
            digest.update(line[start:start + _CHUNK].encode("utf-8"))
    changes = [span for span in spans if lines[span[0]:span[1]] != updated[span[2]:span[3]]]
    try:
        edits = _native_edits(lines, updated, spans, changes, final_newline, join_adjacent=search_refs is not None)
    except HashlineError as error:
        raise HashlineError(f"{path!r}: {error}") from error
    args = {"path": path, "edits": edits}
    return SimpleNamespace(path=path, before=lines, after=updated, digest=digest.hexdigest(), changes=changes,
                           translated=translated, args=args, replacements=replacements)
