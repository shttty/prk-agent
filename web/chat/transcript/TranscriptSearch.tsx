import { useTranslation } from "react-i18next";
import { Group } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import type { TranscriptSearchModel } from "./use-transcript-search.ts";
import { IconX } from "@tabler/icons-react";
export function TranscriptSearch({ model }: { model: TranscriptSearchModel }) {
  const { t } = useTranslation();
  const { searchOpen, searchStatus, searchMatches, closeSearch, searchText, setSearchText, selectSearchMatch, searchIndex, searchError } = model;
  return (
    searchOpen ? <Group className="pi-transcript-search" gap={4} role="search" aria-label={t("transcript.search.region")} data-scope="loaded" data-status={searchStatus} data-count={searchMatches.length} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeSearch(); } }}>
            <TextInput id="transcript-search" size="xs" value={searchText} onChange={(event) => { const value = event.currentTarget.value; setSearchText(value); void selectSearchMatch(value); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.stopPropagation(); void selectSearchMatch(searchText, searchIndex + (event.shiftKey ? -1 : 1)); } }} placeholder={t("transcript.search.placeholder")} aria-label={t("transcript.search.input")} />
            <Text className="pi-search-scope" size="xs" c="dimmed" data-search-scope="loaded">{t("transcript.search.scope")}</Text>
            <Text size="xs" c="dimmed">{searchStatus === "loading" ? t("transcript.search.loading") : searchError || (searchText ? `${searchMatches.length ? searchIndex + 1 : 0}/${searchMatches.length}` : "")}</Text>
            <Button type="button" size="compact-xs" variant="subtle" onClick={() => void selectSearchMatch(searchText, searchIndex - 1)} disabled={!searchMatches.length}>{t("transcript.search.previous")}</Button>
            <Button type="button" size="compact-xs" variant="subtle" onClick={() => void selectSearchMatch(searchText, searchIndex + 1)} disabled={!searchMatches.length}>{t("transcript.search.next")}</Button>
            <ActionIcon type="button" variant="subtle" onClick={closeSearch} aria-label={t("transcript.search.close")}><IconX size={16} /></ActionIcon>
          </Group> : null
  );
}
