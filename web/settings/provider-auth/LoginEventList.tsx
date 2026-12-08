import type { ProviderAuthEvent } from "../../../src/gateway/wire/web-types.ts";
import { Anchor, Button, CopyButton, Group, Stack, Text } from "@mantine/core";

type CopyLinkProps = { value: string; action: string; label: string };

function CopyValue({ value, action, label }: CopyLinkProps) {
  return <CopyButton value={value}>{({ copied, copy }) => <Button variant="subtle" color="gray" size="compact-xs" data-action={action} data-copied={copied || undefined} onClick={copy}>{copied ? "已复制" : label}</Button>}</CopyButton>;
}

function OpenLink({ url, label }: { url: string; label?: string }) {
  return <Group gap={4} wrap="nowrap" className="provider-login-link">
    <Anchor href={url} target="_blank" rel="noopener noreferrer" size="sm" data-action="open-login-link" className="provider-login-url">{label || url}</Anchor>
    <CopyValue value={url} action="copy-login-link" label="复制链接" />
  </Group>;
}

type LoginEventListProps = { events: readonly ProviderAuthEvent[] };

/** Everything the provider reported so far, oldest first: progress lines, links to open, a device code to enter. */
export function LoginEventList({ events }: LoginEventListProps) {
  if (!events.length) return null;
  return <Stack gap={8} id="provider-login-events">
    {events.map((event) => <div key={event.seq} data-login-event={event.type}>
      {event.type === "progress" ? <Text size="sm" c="dimmed">{event.message}</Text> : null}
      {event.type === "info" ? <Stack gap={4}>
        <Text size="sm">{event.message}</Text>
        {event.links?.map((link) => <OpenLink key={link.url} url={link.url} label={link.label} />)}
      </Stack> : null}
      {event.type === "auth_url" ? <Stack gap={4}>
        <Text size="sm">在新标签页打开授权页面：</Text>
        <OpenLink url={event.url} />
        {event.instructions ? <Text size="sm" c="dimmed">{event.instructions}</Text> : null}
      </Stack> : null}
      {event.type === "device_code" ? <Stack gap={4}>
        <Text size="sm">在验证页面输入下面的代码：</Text>
        <Group gap="xs" wrap="nowrap">
          <Text component="code" fz="lg" fw={600} ff="monospace" data-user-code>{event.userCode}</Text>
          <CopyValue value={event.userCode} action="copy-user-code" label="复制代码" />
        </Group>
        <OpenLink url={event.verificationUri} />
      </Stack> : null}
    </div>)}
  </Stack>;
}
