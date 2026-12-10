import { useState } from "react";
import { ActionIcon, Group, Tooltip, UnstyledButton } from "@mantine/core";
import { IconCopy, IconEye } from "@tabler/icons-react";
import { copyLiteral } from "../../clipboard/copy-literal.ts";
import { useFeedback } from "../../transcript/messages/use-feedback.ts";

type VisualBlockToolbarProps = {
  language: string;
  code: string;
  previewLabel: string;
  canPreview: boolean;
  errorNotice?: string | null;
  onShowPreview: () => void;
};

/** Code-block header shown only in source, streaming, error-fallback, or default plain-HTML states. */
export function VisualBlockToolbar({
  language,
  code,
  previewLabel,
  canPreview,
  errorNotice,
  onShowPreview,
}: VisualBlockToolbarProps) {
  const [feedback, setFeedback] = useFeedback();
  const [copySucceeded, setCopySucceeded] = useState<boolean | null>(null);
  const copy = async () => {
    const success = await copyLiteral(code);
    setCopySucceeded(success);
    setFeedback(success ? "已复制" : "复制失败，请手动复制");
  };
  const previewTitle = `查看${previewLabel}`;
  return (
    <div className="code-toolbar">
      <span className="code-language">{language}</span>
      {errorNotice ? <span className="pi-visual-error" data-visual-error="true" title={errorNotice}>图表语法有误</span> : null}
      <Group gap={4} wrap="nowrap">
        {canPreview ? (
          <UnstyledButton
            type="button"
            className="pi-visual-toggle"
            data-action="toggle-visual-mode"
            data-mode="source"
            aria-label={previewTitle}
            title={previewTitle}
            onClick={onShowPreview}
          >
            <IconEye size={14} aria-hidden />
            <span>{previewLabel}</span>
          </UnstyledButton>
        ) : null}
        <Tooltip
          opened={Boolean(feedback)}
          label={<span data-state={copySucceeded === false ? "failure" : "success"} role="status" aria-live="polite">{feedback}</span>}
          position="left"
          withinPortal={false}
          color={copySucceeded === false ? "red" : undefined}
        >
          <ActionIcon
            className="code-copy"
            data-action="copy-code"
            variant="subtle"
            size="sm"
            onClick={() => void copy()}
            aria-label={`复制 ${language} 代码`}
            title={`复制 ${language} 代码`}
          >
            <IconCopy size={15} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </div>
  );
}
