import { useTranslation } from "react-i18next";
import type { ProviderAuthPrompt } from "../../../src/gateway/wire/web-types.ts";
import type { FormEvent } from "react";
import { useState } from "react";
import { Button, Group, PasswordInput, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";

type LoginPromptFormProps = { prompt: ProviderAuthPrompt; busy: boolean; onSubmit: (promptId: string, value: string) => void };

/**
 * The provider's current question: a pasted callback URL or code, plain text, a secret (masked, never autofilled) or
 * a choice. The typed value is handed over once and cleared at once; it is never kept in page state afterwards.
 */
export function LoginPromptForm({ prompt, busy, onSubmit }: LoginPromptFormProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim() || busy) return;
    onSubmit(prompt.promptId, value);
    setValue("");
  };
  if (prompt.type === "select") {
    return <Stack gap={6} id="provider-login-prompt" data-prompt-type="select">
      <Text size="sm">{prompt.message}</Text>
      {prompt.options.map((option) => <UnstyledButton key={option.id} className="provider-login-option" data-option-id={option.id} disabled={busy} onClick={() => onSubmit(prompt.promptId, option.id)}>
        <Text size="sm">{option.label}</Text>
        {option.description ? <Text size="xs" c="dimmed">{option.description}</Text> : null}
      </UnstyledButton>)}
    </Stack>;
  }
  const label = prompt.type === "manual_code" ? t("providerAuth.prompt.manual", { message: prompt.message }) : prompt.message;
  const common = { id: "provider-login-input", label, placeholder: prompt.placeholder, value, autoFocus: true, autoComplete: "off", spellCheck: false, onChange: (event: { currentTarget: HTMLInputElement }) => setValue(event.currentTarget.value) };
  return <form id="provider-login-prompt" data-prompt-type={prompt.type} onSubmit={submit}>
    <Stack gap={8}>
      {prompt.type === "secret" ? <PasswordInput {...common} /> : <TextInput {...common} />}
      <Group justify="flex-end"><Button type="submit" size="compact-sm" data-action="submit-login-input" loading={busy} disabled={!value.trim()}>{t("providerAuth.prompt.submit")}</Button></Group>
    </Stack>
  </form>;
}
