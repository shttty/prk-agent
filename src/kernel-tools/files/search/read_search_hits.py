import json
import os
from pathlib import Path
from .decode_search_bytes import _event_bytes
from .validate_text_file import _text_file


def hits(child, includes, state=None, context=0, limit=None):
    limited = limit is not None
    loaded, loaded_raw = None, None
    valid = False
    last_match = 0
    for encoded in child.stdout:
        event = json.loads(encoded)
        if event["type"] not in ("match", "context"):
            continue
        data = event["data"]
        raw_path = _event_bytes(data["path"])
        if raw_path != loaded_raw:
            if limited and state["limit_reached"]:
                break
            loaded_raw = raw_path
            valid = includes(raw_path)
            if valid:
                loaded = Path(os.fsdecode(raw_path)).resolve()
                valid = _text_file(loaded)
        if not valid:
            continue
        number = data["line_number"]
        if limited and state["limit_reached"] and number > last_match + context:
            break
        matched = event["type"] == "match" and not (limited and state["limit_reached"])
        if matched and limited:
            state["matches"] += 1
            last_match = number
            state["limit_reached"] = state["matches"] >= limit
        # LF is the row separator; strip its CR, and the BOM on the first row only.
        raw = _event_bytes(data["lines"])
        if raw.endswith(b"\n"):
            raw = raw[:-1].removesuffix(b"\r")
        if number == 1:
            raw = raw.removeprefix(b"\xef\xbb\xbf")
        yield {"path": str(loaded), "number": number, "text": raw.decode("utf-8"), "match": matched}
    else:
        child.wait()
