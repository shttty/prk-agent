import { useTranslation } from "react-i18next";
import { Button } from "@mantine/core";

type BrowsePathButtonProps = { mode: "directory" | "file"; connected: boolean; onBrowse: (mode: "directory" | "file") => void };

export function BrowsePathButton({ mode, connected, onBrowse }: BrowsePathButtonProps) {
  const { t } = useTranslation();
  const id = mode === "file" ? "browse-target-python" : "browse-target-directory";
  return <Button id={id} variant="default" onClick={() => onBrowse(mode)} disabled={!connected}>{t("instances.path.browse")}</Button>;
}
