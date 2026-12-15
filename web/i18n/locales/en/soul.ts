export default {
  editor: {
    unconfigured: "session.soulFile is not configured",
    hint: "Once saved, changes apply when sessions are created, woken, or reloaded",
    conflict: "The file changed externally. Reload it to continue",
    reload: "Reload",
    label: "Persona file",
    characters_one: "{{formatted}} character",
    characters_other: "{{formatted}} characters",
    revert: "Revert",
    save: "Save",
    dirty_one: "{{formatted}} character · Unsaved changes",
    dirty_other: "{{formatted}} characters · Unsaved changes",
  }
} as const;
