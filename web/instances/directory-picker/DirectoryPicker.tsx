import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Button, Center, Flex, Group, Stack, Switch, Text, TextInput } from "@mantine/core";
import { IconChevronUp, IconSearch } from "@tabler/icons-react";
import { FormError } from "../../design-system/form-error/FormError.tsx";
import { PickerEntries } from "./PickerEntries.tsx";
import type { DirectoryState } from "./directory-types.ts";
import "./directory-picker.css";

type DirectoryPickerProps = {
  directory: DirectoryState;
  onBrowse: (path: string) => void | Promise<void>;
  onBack: () => void;
  onSelect: (path: string) => void;
  selectDisabled?: boolean;
  mode?: "directory" | "file";
};

/** Browses a target's file system by absolute path. `mode="file"` picks a file (directories still open), otherwise a directory. */
export function DirectoryPicker({ directory, onBrowse, onBack, onSelect, selectDisabled = false, mode = "directory" }: DirectoryPickerProps) {
  const { t } = useTranslation();
  const fileMode = mode === "file";
  useBackToClose(true, onBack, true);
  const [query, setQuery] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const path = directory.path.trim();
  const parent = path.split("/").slice(0, -1).join("/") || "/";
  const navigationDisabled = directory.loading;
  const selectionDisabled = navigationDisabled || Boolean(directory.error) || selectDisabled || !path;
  // The filter belongs to the listed directory; another directory starts unfiltered.
  const browse = (next: string) => { setQuery(""); void onBrowse(next); };

  return (
    <Stack id="directory-picker" gap={10} className="management-directory-picker" data-mode={mode}>
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap={10}>
        <div>
          <Text fw={600}>{fileMode ? t("instances.directory.python") : t("instances.directory.cwd")}</Text>
          <Text size="sm" c="dimmed">{fileMode ? t("instances.directory.executable") : t("instances.directory.folders")}</Text>
        </div>
        <Button data-action="directory-back" variant="subtle" size="compact-sm" onClick={onBack}>{t("instances.directory.back")}</Button>
      </Group>
      <Flex direction={{ base: "column", sm: "row" }} align={{ base: "flex-start", sm: "center" }} justify="space-between" gap={8} role="toolbar" aria-label={t("instances.directory.navigation")}>
        <Button data-action="directory-up" variant="subtle" size="compact-sm" leftSection={<IconChevronUp size={16} aria-hidden="true" />} aria-label={t("instances.directory.parentLabel")} disabled={navigationDisabled || directory.atRoot || path === "/"} onClick={() => browse(parent)}>{t("instances.directory.parent")}</Button>
        <Text size="sm" c="dimmed" truncate="end" ta={{ base: "left", sm: "right" }} w={{ base: "100%", sm: "auto" }} flex={{ sm: "1 1 auto" }} className="management-directory-path" data-path={path} data-at-root={String(directory.atRoot)}>{path}</Text>
      </Flex>
      <Group wrap="nowrap" gap={12}>
        <TextInput id="directory-filter" flex={1} size="xs" type="search" leftSection={<IconSearch size={14} aria-hidden="true" />}
          placeholder={t("instances.directory.filter")} aria-label={t("instances.directory.filterLabel")} autoComplete="off" spellCheck={false} value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          // Escape clears a filter instead of closing the dialog: Mantine's modal skips Escape from a target carrying this attribute.
          data-mantine-stop-propagation={query ? "true" : undefined}
          onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} />
        <Switch id="directory-hidden" size="xs" label={t("instances.directory.hidden")} checked={showHidden} onChange={(event) => setShowHidden(event.currentTarget.checked)} />
      </Group>
      <FormError>{directory.error}</FormError>
      <div className="management-directory-list" aria-busy={navigationDisabled}>
        {directory.loading ? (
          <Center mih={94} p="md"><Text size="sm" c="dimmed" ta="center">{t("instances.directory.loading")}</Text></Center>
        ) : directory.error ? null : (<>
          <PickerEntries entries={directory.entries} showHidden={showHidden} query={query} fileMode={fileMode} onOpen={browse} onPick={onSelect} />
          {directory.truncated ? <Text size="sm" c="dimmed" p="xs" data-state="truncated">{t("instances.directory.truncated")}</Text> : null}
        </>)}
      </div>
      <Group justify="flex-end" gap={8} className="management-directory-footer">
        <Button variant="default" onClick={onBack}>{t("instances.directory.cancel")}</Button>
        {fileMode ? null : <Button data-action="directory-select" disabled={selectionDisabled} onClick={() => onSelect(path)}>{t("instances.directory.select")}</Button>}
      </Group>
    </Stack>
  );
}
