// One composer attachment in a user message: a line of exactly `[prk-attachment path="<JSON string>"]`.
export const ATTACHMENT_REFERENCE = /^\[prk-attachment path=("(?:[^"\\]|\\.)*")\]$/u;
