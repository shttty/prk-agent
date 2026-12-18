import { useTranslation } from "react-i18next";
import { Text } from "@mantine/core";
import type { SessionRows } from "../../workbench/store/store-types.ts";
import { FlatSessionRow } from "./FlatSessionRow.tsx";
import { searchHits } from "./grouping/search-hits.ts";
import { matchesStatusFilter, type StatusFilter } from "./grouping/matches-status-filter.ts";
import type { TargetMap } from "./sidebar-types.ts";

type SearchResultsProps = { query: string; statusFilter?: StatusFilter | null; sessions: SessionRows; targets: TargetMap; projectView: boolean; selectedSessionId: string | null; onSelected: (sessionId: string) => void };

/** The list while searching: matching sessions (filtered by active status when set), flat, each with the group it sits in. */
export function SearchResults({ query, statusFilter = null, sessions, targets, projectView, selectedSessionId, onSelected }: SearchResultsProps) {
  const { t } = useTranslation();
  const hits = searchHits(sessions, targets, query).filter((row) => !statusFilter || matchesStatusFilter(row, statusFilter));
  if (!hits.length) return <Text size="sm" c="var(--pi-sidebar-dim)" px="sm" py="md" data-search-empty="">{t("sidebar.searchResults.empty")}</Text>;
  return hits.map((row) => <FlatSessionRow key={row.sessionId} sessionRow={row} sessions={sessions} targets={targets} projectView={projectView} query={query} selected={row.sessionId === selectedSessionId} onSelected={onSelected} />);
}
