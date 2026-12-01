def _memory_loop():
    # Idle kernels publish changes to the limit and OOM count; busy cells sample every interval.
    while not _memory_stop.wait(_memory_interval):
        _memory_publish(periodic=True)


