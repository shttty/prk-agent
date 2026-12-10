import { useState, type RefObject } from "react";
import { ActionIcon, Group, Tooltip, UnstyledButton } from "@mantine/core";
import { IconCode, IconCopy, IconEye, IconMaximize } from "@tabler/icons-react";
import { copyLiteral } from "../../clipboard/copy-literal.ts";
import { useFeedback } from "../../transcript/messages/use-feedback.ts";

type VisualBlockToolbarProps = {
  language: string;
  code: string;
  mode: "preview" | "source";
  previewLabel: string;
  canToggle: boolean;
  canExpand: boolean;
  expandLabel: string;
  errorNotice?: string | null;
  onToggleMode: () => void;
  onExpand: () => void;
  expandButtonRef: RefObject<HTMLButtonElement | null>;
};

export function VisualBlockToolbar({
  language,
  code,
  mode,
  previewLabel,
  canToggle,
  canExpand,
  expandLabel,
  errorNotice,
  onToggleMode,
  onExpand,
  expandButtonRef,
}: VisualBlockToolbarProps) {
  const [feedback, setFeedback] = useFeedback();
  const [copySucceeded, setCopySucceeded] = useState<boolean | null>(null);
  const copy = async () => {
    const success = await copyLiteral(code);
    setCopySucceeded(success);
    setFeedback(success ? "已复制" : "复制失败，请手动复制");
  };
  const toggleTitle = mode === "preview" ? "查看源码" : `查看${previewLabel}`;
  return (
    <div className="code-toolbar">
      <span className="code-language">{language}</span>
      {errorNotice ? <span className="pi-visual-error" data-visual-error="true" title={errorNotice}>图表语法有误</span> : null}
      <Group gap={4} wrap="nowrap">
        {canToggle ? (
          <UnstyledButton
            type="button"
            className="pi-visual-toggle"
            data-action="toggle-visual-mode"
            data-mode={mode}
            aria-pressed={mode === "preview"}
            aria-label={toggleTitle}
            title={toggleTitle}
            onClick={onToggleMode}
          >
            {mode === "preview" ? <IconCode size={14} aria-hidden /> : <IconEye size={14} aria-hidden />}
            <span>{mode === "preview" ? "源码" : previewLabel}</span>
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
        {canExpand ? (
          <ActionIcon
            ref={expandButtonRef}
            className="code-copy"
            data-action="expand-visual"
            variant="subtle"
            size="sm"
            onClick={onExpand}
            aria-label={expandLabel}
            title={expandLabel}
          >
            <IconMaximize size={15} />
          </ActionIcon>
        ) : null}
      </Group>
    </div>
  );
}
