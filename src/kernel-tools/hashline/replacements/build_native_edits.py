from ..assemble_error import HashlineError


def _native_edits(lines, updated, spans, changes, final_newline, *, join_adjacent):
    edits = []
    working = "".join(lines).replace("\r\n", "\n")
    cursor, position = len(lines), len(working)
    selected = changes or spans
    if join_adjacent:
        selected = _join_adjacent(selected)
    for index in reversed(range(len(selected))):
        start, end, new_start, new_end = selected[index]
        # Later replacements leave every preceding normalized offset intact.
        while cursor > start:
            cursor -= 1
            position -= len(lines[cursor]) - lines[cursor].endswith("\r\n")
        old_text = "".join(lines[start:end]).replace("\r\n", "\n")
        new_text = "".join(updated[new_start:new_end]).replace("\r\n", "\n")
        if start == end == len(lines) and not final_newline and not any(a <= start - 1 < b for a, b, _, _ in spans):
            # Appending after an untouched EOF needs a separator outside the inserted span.
            new_text = "\n" + new_text
        if not working.startswith(old_text, position):
            raise HashlineError("Cannot map the edit to an exact native-tool replacement")
        stop = position + len(old_text)
        low, high, radius = position, stop, 64
        while (not old_text and working) or working.find(old_text) != low or working.find(old_text, low + 1) != -1:
            low, high = max(0, low - radius), min(len(working), high + radius)
            old_text = working[low:high]
            radius *= 2
        if low != position or high != stop:
            new_text = "".join((working[low:position], new_text, working[stop:high]))
        if index and old_text != new_text:
            working = "".join((working[:low], new_text, working[high:]))
        edits.append({"oldText": old_text, "newText": new_text})
    return edits


def _join_adjacent(spans):
    joined = []
    for start, end, new_start, new_end in spans:
        if joined and joined[-1][1] == start:
            start, _, new_start, _ = joined.pop()
        joined.append((start, end, new_start, new_end))
    return joined
