import { t } from "../../i18n/assemble-i18n.ts";
import type { AskQuestion } from "./ask-types.ts";

export function askQuestionText(question: AskQuestion): AskQuestion {
  if (question.code !== "kernel-memory-approval" || !question.params) return question;
  return {
    ...question,
    header: t("ask.memory.header"), question: t("ask.memory.question", question.params),
    options: [{ label: t("ask.memory.approve") }, { label: t("ask.memory.reject") }],
  };
}
