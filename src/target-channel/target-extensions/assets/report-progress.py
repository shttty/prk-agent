def asset_progress(ctx, command, sha):
    previous = None
    sent_at = 0

    def report(stage, completed, final=False):
        nonlocal previous, sent_at
        now = time.monotonic()
        if previous and previous[0] == stage:
            if completed <= previous[1] or (not final and now - sent_at < 0.25):
                return
        previous = (stage, completed)
        sent_at = now
        ctx.emit({"t": "assetProgress", "id": command["id"], "sha256": sha,
                  "stage": stage, "completed": completed})

    report("start", 0)
    return report
