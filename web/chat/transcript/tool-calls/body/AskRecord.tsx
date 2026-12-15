import { useTranslation } from "react-i18next";
import { Stack } from "@mantine/core";
import type { askRecord } from "../../../tool-text/ask-record.ts";

/** An `ask` call's questions and, once answered, what the user chose (from the result's structured record, not the raw JSON). */
export function AskRecord({ record }: { record: ReturnType<typeof askRecord> }) {
  const { t } = useTranslation();
  return (
    <Stack gap={8} className="pi-ask-record" data-outcome={record.outcome}>
      {record.rows.map((row) => (
        <Stack key={row.id} gap={1} miw={0} data-ask-record={row.id} data-answered={row.answer?.answered ? "true" : "false"}>
          <div className="pi-ask-record-question">{row.label ? <strong>{row.label}</strong> : null}{row.question}</div>
          {row.answer ? (
            <div className="pi-ask-record-answer">
              {row.answer.answered
                ? <span>{[row.answer.selected.join(t("toolCalls.ask.separator")), row.answer.custom ? `“${row.answer.custom}”` : ""].filter(Boolean).join(" + ")}</span>
                : <span className="is-missing">{t("toolCalls.ask.missing")}</span>}
              {row.answer.auto ? <span className="pi-ask-record-meta" data-auto="true">{t("toolCalls.ask.auto")}</span> : null}
              {row.answer.note ? <div className="pi-ask-record-note">{t("toolCalls.ask.note", { note: row.answer.note })}</div> : null}
            </div>
          ) : null}
        </Stack>
      ))}
      {record.outcome === "chat" ? <div className="pi-io-note" data-kind="ask-chat">{t("toolCalls.ask.chat")}</div> : null}
      {record.outcome === "cancelled" ? <div className="pi-io-note" data-kind="ask-cancelled">{t("toolCalls.ask.cancelled")}</div> : null}
    </Stack>
  );
}
