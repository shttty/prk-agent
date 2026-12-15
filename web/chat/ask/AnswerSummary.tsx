import { useTranslation } from "react-i18next";
import type { AskQuestion, EffectiveAnswer } from "./ask-types.ts";

/** What a question's answer reads like in the review list. */
export function AnswerSummary({ question, answer }: { question: AskQuestion; answer: EffectiveAnswer }) {
  const { t } = useTranslation();
  const labels = answer.selected.map((index) => question.options[index]?.label);
  return <>
    <span className="pi-ask-review-answer">{[labels.join(t("ask.answer.separator")), answer.custom?.text.trim() ? `“${answer.custom.text.trim()}”` : ""].filter(Boolean).join(" + ")}</span>
    {answer.note?.text.trim() ? <span className="pi-ask-review-note">{t("ask.answer.note", { note: answer.note.text.trim() })}</span> : null}
  </>;
}
