// Read-only slices for PRK metadata readers. Opening a file through Pi may rewrite its history.
export function historyView(header, entries) {
  return {
    getHeader: () => header,
    getSessionId: () => header.id,
    getEntries: () => entries,
    getEntryCount: () => entries.length,
    getLeafId: () => entries.at(-1)?.id ?? null,
  };
}
