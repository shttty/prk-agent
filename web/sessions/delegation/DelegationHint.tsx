import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
import { useTranslation } from "react-i18next";
import type { DelegationLevel, DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";
import type { KeyboardEvent } from "react";
import { useState } from "react";
import { Popover, UnstyledButton } from "@mantine/core";
import { DELEGATION_UNSET, delegationDescription, delegationOptions } from "./delegation-constants.ts";
import "./delegation.css";

type DelegationHintProps = {
  level: DelegationLevel;
  id?: string;
  policies: Readonly<Record<string, DelegationPolicy>>;
};

export function DelegationHint({ level, id, policies }: DelegationHintProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  useBackToClose(opened, () => setOpened(false), true);
  const policy = Object.hasOwn(policies, level) ? policies[level] : undefined;
  const text = policy ? delegationDescription(policy, level) : level ? t("delegation.delegationHint.unknown") : DELEGATION_UNSET.text;
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || !opened) return;
    event.stopPropagation();
    setOpened(false);
  };
  return <Popover opened={opened} onDismiss={() => setOpened(false)} position="bottom-start" width="min(340px, calc(100vw - 1rem))" shadow="md" withinPortal withRoles={false} closeOnEscape={false}>
    <Popover.Target>
      <UnstyledButton id={id} className="delegation-hint" ta="start" aria-expanded={opened} data-delegation-hint={level || "unset"}
        data-mantine-stop-propagation={opened ? "true" : undefined}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpened(true); }}
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setOpened(false); }}
        onClick={() => setOpened((value) => !value)}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setOpened(true); }}
        onBlur={() => setOpened(false)}
        onKeyDown={closeOnEscape}>{text}</UnstyledButton>
    </Popover.Target>
    <Popover.Dropdown className="delegation-compare" data-delegation-compare onKeyDown={closeOnEscape}>
      {delegationOptions(policies).map(({ value }) => {
        const compared = policies[value];
        return compared && <div key={value} className="delegation-compare-row" data-current={value === level || undefined}>
          <code>{value}</code><span>{delegationDescription(compared, value)}</span>
        </div>;
      })}
    </Popover.Dropdown>
  </Popover>;
}
