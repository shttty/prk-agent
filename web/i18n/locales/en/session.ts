export default {
  create: {
    forkLabel: "{{label}} · Fork",
    newSession: "New session",
    unconfirmed: "New session not confirmed. Refresh the list.",
    created: "Created {{label}}.",
    failed: "Could not create the session.",
    banner: "New session not confirmed. Refresh the list."
  },
  recover: {
    start: "Could not start in the new execution environment.",
    startDetail: "Could not start in the new execution environment. {{detail}}",
    failedDetail: "Could not recover the execution environment. {{detail}}",
    refresh: "Recovery not confirmed. Please refresh.",
    switched: "Switched to the new execution environment. {{issue}}. Complete the instance settings before running.",
    setup: "{{issue}}. Complete the instance settings before running.",
    failed: "Could not recover the execution environment.",
    error: "Session recovery not confirmed.",
    banner: "Recovery not confirmed. Please refresh."
  },
  storage: {
    cleanup: "History was deleted, but browser storage cleanup failed.",
    read: "Browser storage is unavailable. Drafts will be lost on refresh.",
    write: "Browser storage is unavailable. Drafts will be lost on refresh."
  },
  open: {
    invalidHistory: "The service did not return matching read-only history.",
    invalidSnapshot: "The service did not return matching read-only history.",
    failed: "Could not open the execution session.",
    banner: "Could not load the session. Try again."
  },
  archive: {
    invalidPreview: "The service did not return a valid archive preview.",
    invalidProjectPreview: "The service did not return a valid project archive preview.",
    projectUnconfirmed: "Project archive not confirmed.",
    moveUnconfirmed: "Move to archive not confirmed.",
    failed: "Could not confirm the archive outcome.",
    purgeUnconfirmed: "Permanent deletion not confirmed.",
    restoreUnconfirmed: "Unarchive not confirmed."
  },
  project: {
    assignFailed: "Could not save the project assignment.",
    assignUnconfirmed: "Could not save the project assignment.",
    createUnconfirmed: "Project creation not confirmed.",
    defaultsUnconfirmed: "Could not confirm that the project’s default directory was saved."
  },
  manage: {
    unconfirmed: "Child session management action not confirmed.",
    confirmed: "Child session management action confirmed.",
    failed: "Child session management action not confirmed.",
    refresh: "Outcome unconfirmed. Please refresh."
  },
  rename: {
    unconfirmed: "Rename not confirmed.",
    saved: "Session name saved.",
    failed: "Could not save the session name.",
    banner: "Rename not confirmed."
  },
  wake: {
    unconfirmed: "The service did not confirm the wake request outcome.",
    deployment: "Environment setup failed. The session did not wake.",
    failed: "Could not wake the session: {{reason}}"
  }
} as const;
