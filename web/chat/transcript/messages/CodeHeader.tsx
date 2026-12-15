import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Tooltip } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { IconCopy } from "@tabler/icons-react";
import { copyLiteral } from "../../clipboard/copy-literal.ts";
import { useFeedback } from "./use-feedback.ts";
export function CodeHeader({ language, code }: { language?: string; code: string }) {
  const { t } = useTranslation();
  const [feedback, setFeedback] = useFeedback();
  const [copySucceeded, setCopySucceeded] = useState<boolean | null>(null);
  const copy = async () => {
    const success = await copyLiteral(code);
    setCopySucceeded(success);
    setFeedback(success ? t("transcript.code.copied") : t("transcript.code.failed"));
  };
  return (
    <div className="code-toolbar">
      <span className="code-language">{language || "text"}</span>
      <Tooltip opened={Boolean(feedback)} label={<span data-state={copySucceeded === false ? "failure" : "success"} role="status" aria-live="polite">{feedback}</span>} position="left" withinPortal={false} color={copySucceeded === false ? "red" : undefined}><ActionIcon className="code-copy" data-action="copy-code" variant="subtle" size="sm" onClick={() => void copy()} aria-label={t("transcript.code.copy", { language: language || "text" })} title={t("transcript.code.title", { language: language || "text" })}><IconCopy size={15} /></ActionIcon></Tooltip>
    </div>
  );
}
