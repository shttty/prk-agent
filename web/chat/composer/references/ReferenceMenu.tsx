import { useTranslation } from "react-i18next";
import { Box, Button, Text } from "@mantine/core";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import type { ComposerModel } from "../composer-model-types.ts";
import { referenceAvailable } from "./reference-available.ts";

export function ReferenceMenu({ model }: { model: ComposerModel }) {
  const { t } = useTranslation();
  const { referenceMenuOpen, referenceListRef, references, referenceCandidates, referenceIndex, setReferenceIndex, selectReference } = model;
  if (!referenceMenuOpen) return null;
  const { loading, error, truncated } = referenceCandidates;
  return <Box id="native-reference-list" ref={referenceListRef} className="pi-candidates pi-reference-candidates-menu" role="listbox" aria-label={model.sessionSearch ? t("composer.references.sessions") : t("composer.references.files")} data-status={references.length ? "ready" : loading ? "loading" : error ? "error" : "empty"}>
    {references.map((reference, index) => {
      const session = reference.type === "session";
      const directory = reference.navigable === true;
      const selectable = referenceAvailable(reference);
      const kind = session ? "session" : directory ? "directory" : selectable ? "file" : "other";
      const label = reference.name || reference.path;
      return <Button key={session ? `session:${reference.sessionId}` : `file:${reference.path || label || index}`} id={`native-reference-option-${index}`} className={index === referenceIndex ? "is-active" : undefined} variant="subtle" size="compact-sm" type="button" role="option" aria-selected={index === referenceIndex} aria-disabled={!selectable || undefined} data-path={reference.path} data-kind={kind} data-session-id={session ? reference.sessionId : undefined} title={label} onMouseDown={(event) => event.preventDefault()} onMouseMove={() => { if (selectable) setReferenceIndex(index); }} onClick={selectable ? () => selectReference(reference) : undefined}>
        <strong>{session ? "" : "@"}{label}{directory ? "/" : ""}</strong>
        {session ? <span>{reference.projectName ? t("composer.references.project", { project: reference.projectName }) : t("composer.references.session")}</span> : !selectable ? <span>{t("composer.references.disabled")}</span> : null}
      </Button>;
    })}
    {loading ? <Text size="xs" c="dimmed">{t("composer.references.loading")}</Text> : null}
    {error ? <InlineAlert id="native-reference-error" data-reason={error.reason}>{error.text}</InlineAlert> : null}
    {!loading && !error && !references.length ? <Text size="xs" c="dimmed">{model.sessionSearch ? t("composer.references.noSession") : t("composer.references.noFile")}</Text> : null}
    {!loading && !error && truncated ? <Text id="native-reference-truncated" size="xs" c="dimmed" data-state="truncated">{t("composer.references.truncated")}</Text> : null}
  </Box>;
}
