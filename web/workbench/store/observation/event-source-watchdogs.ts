/** Each browser observation owns one visibility listener and idle timer, retired with its source. */
export const eventSourceWatchdogs = new WeakMap<EventSource, () => void>();
