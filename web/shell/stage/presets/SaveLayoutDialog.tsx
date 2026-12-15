import { useTranslation } from "react-i18next";
import type { FormEvent } from "react";
import type { SavedPreset } from "./preset-types.ts";
import { useState } from "react";
import { Modal } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { layoutNameProblem } from "./layout-name-problem.ts";

const PROBLEMS = { empty: "layout.save.empty", taken: "layout.save.taken" } as const;

type SaveLayoutDialogProps = { opened: boolean; saved: readonly SavedPreset[]; onCancel: () => void; onSave: (name: string) => void };

/** Name the current arrangement. An empty or taken name (built-in ones included) is refused with the reason. */
export function SaveLayoutDialog({ opened, saved, onCancel, onSave }: SaveLayoutDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<"empty" | "taken" | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = layoutNameProblem(name, saved);
    if (found) { setProblem(found); return; }
    onSave(name.trim());
    setName("");
    setProblem(null);
  };
  return <Modal id="save-layout-dialog" opened={opened} onClose={() => { setProblem(null); onCancel(); }} title={t("layout.save.title")} size="sm" centered>
    <form onSubmit={submit}>
      <TextInput id="layout-name" data-autofocus label={t("layout.save.name")} value={name} error={problem ? t(PROBLEMS[problem]) : null} data-problem={problem ?? undefined}
        onChange={(event) => { setName(event.currentTarget.value); setProblem(null); }} />
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" data-action="cancel" onClick={() => { setProblem(null); onCancel(); }}>{t("layout.save.cancel")}</Button>
        <Button id="confirm-save-layout" type="submit">{t("layout.save.submit")}</Button>
      </Group>
    </form>
  </Modal>;
}
