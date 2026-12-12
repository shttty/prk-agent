def _render(row, rows=None):
    omitted = row["omitted"]
    if omitted:
        text = f"[{row['bytes']} bytes not shown; use this ref to edit.]"
    else:
        text = row["text"]
        if extra := row.get("omitted_chars"):
            text += f" …[+{extra} chars]"
            omitted = True
    prefix = row.get("kind", ">" if row.get("match") else "")
    anchor = f"{prefix}{row['ref']}│"
    if rows is not None:
        rows.append(("text",) if omitted else (prefix or "line", len(anchor), row["number"]))
    return f"{anchor}{text}"
