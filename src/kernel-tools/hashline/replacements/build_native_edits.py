from ..assemble_error import HashlineError


def _native_edits(lines, updated, spans, changes, final_newline, *, join_adjacent):
    edits = []
    before = working = "".join(lines).replace("\r\n", "\n")
    selected = changes or spans
    if join_adjacent:
        selected = _join_adjacent(selected)
    for start, end, new_start, new_end in reversed(selected):
        old_text = "".join(lines[start:end]).replace("\r\n", "\n")
        new_text = "".join(updated[new_start:new_end]).replace("\r\n", "\n")
        position = len("".join(lines[:start]).replace("\r\n", "\n"))
        if start == end == len(lines) and not final_newline and not any(a <= start - 1 < b for a, b, _, _ in spans):
            # Appending after an untouched EOF needs a separator outside the inserted span.
            new_text = "\n" + new_text
        if working[position:position + len(old_text)] != old_text:
            raise HashlineError("Cannot map the edit to an exact native-tool replacement")
        low, high, radius = position, position + len(old_text), 64
        while (not old_text and working) or working.find(old_text) != low or working.find(old_text, low + 1) != -1:
            left, right = max(0, low - radius), min(len(working), high + radius)
            new_text = working[left:low] + new_text + working[high:right]
            low, high = left, right
            old_text = working[low:high]
            radius *= 2
            if len(old_text.encode("utf-8")) + len(new_text.encode("utf-8")) > 1024 * 1024:
                raise HashlineError("Unique native edit context exceeds the 1 MiB callback limit; nothing written")
        working = working[:low] + new_text + working[high:]
        edits.append({"oldText": old_text, "newText": new_text})
    return edits, before, working


def _join_adjacent(spans):
    joined = []
    for start, end, new_start, new_end in spans:
        if joined and joined[-1][1] == start:
            start, _, new_start, _ = joined.pop()
        joined.append((start, end, new_start, new_end))
    return joined
