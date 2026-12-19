import { ActionIcon, Button, Group, SegmentedControl, Text, TextInput } from "@mantine/core";
import { IconPlus, IconServer, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { SshDraft } from "./use-ssh-draft.ts";

type RouteRowsProps = { draft: SshDraft; onRouteResize: () => void };

export function RouteRows({ draft, onRouteResize }: RouteRowsProps) {
  const { t } = useTranslation();
  const { rows, setRows, proxy, setProxy, generated } = draft;
  const last = rows.length - 1;
  function add() {
    const next = rows.slice();
    next.splice(last, 0, { host: "", port: "" });
    setRows(next);
    onRouteResize();
  }
  return <>
    <Group gap={6} wrap="nowrap" c="dimmed">
      <Text size="xs" w={70}>{t("instances.ssh.order")}</Text>
      <Text size="xs" flex={1}>{t("instances.ssh.host")}</Text>
      <Text size="xs" w={94}>{t("instances.ssh.port")}</Text>
    </Group>
    {rows.map((row, index) => {
      const target = index === last;
      const name = target ? t("instances.ssh.target") : t("instances.ssh.jump", { number: index + 1 });
      const invalid = generated.index === index ? generated.error : undefined;
      function update(field: "host" | "port", value: string) {
        setRows(rows.map((item, i) => i === index ? { ...item, [field]: value } : item));
      }
      return <Group gap={6} wrap="nowrap" key={target ? "target" : index} data-hop={index}>
        <Group gap={4} w={70} wrap="nowrap">
          {target && <IconServer size={15} />}<Text size="xs" fw={500}>{name}</Text>
        </Group>
        <TextInput flex={1} miw={0} error={invalid === "host"} autoCapitalize="off" spellCheck={false} autoComplete="off"
          autoFocus={index === last - 1 && !row.host}
          id={`ssh-host-${index}`} aria-label={`${name} ${t("instances.ssh.host")}`} value={row.host}
          placeholder={target ? "user@host" : "user@jump"} onChange={(event) => update("host", event.currentTarget.value)} />
        <TextInput w={64} error={invalid === "port"} inputMode="numeric" autoComplete="off" styles={{ input: { paddingInline: 6 } }}
          id={`ssh-port-${index}`} aria-label={`${name} ${t("instances.ssh.port")}`} placeholder={t("instances.ssh.defaultPort")}
          value={row.port} onChange={(event) => update("port", event.currentTarget.value)} />
        {target ? <span style={{ width: 24 }} /> : <ActionIcon size={24} variant="subtle" color="gray"
          data-action="remove-jump" aria-label={t("instances.ssh.remove", { number: index + 1 })}
          onClick={() => {
            setRows(rows.filter((_, i) => i !== index));
            if (last === 1) setProxy(false);
            onRouteResize();
          }}><IconX size={15} /></ActionIcon>}
      </Group>;
    })}
    <Group justify="space-between" gap={6}>
      <Button data-action="add-jump" variant="subtle" size="xs" leftSection={<IconPlus size={14} />} onClick={add}>{t("instances.ssh.add")}</Button>
      {last > 0 && <SegmentedControl id="ssh-method" size="xs" value={proxy ? "proxy" : "nested"} onChange={(value) => setProxy(value === "proxy")}
        data={[{ value: "nested", label: t("instances.ssh.nested") }, { value: "proxy", label: t("instances.ssh.proxy") }]} />}
    </Group>
    <Text size="xs" c="dimmed">{last === 0 ? t("instances.ssh.directHint") : proxy ? t("instances.ssh.proxyHint") : t("instances.ssh.nestedHint")}</Text>
  </>;
}
