const kind = "[a-z][a-z0-9_-]{0,31}";
export const ENTRY_ID_PATTERN = `^${kind}:[A-Za-z0-9][A-Za-z0-9._-]{0,94}$`;
export const ENTRY_ID_MAX_CHARS = 128;
