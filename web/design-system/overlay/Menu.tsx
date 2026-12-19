import { Menu as MantineMenu, useMenuContext, type MenuProps } from "@mantine/core";
import { useBackToClose } from "./use-back-to-close.ts";

function MenuBack() {
  const { opened, closeDropdownImmediately } = useMenuContext();
  useBackToClose(opened, closeDropdownImmediately, true);
  return null;
}

export function Menu({ children, ...props }: MenuProps) {
  return <MantineMenu {...props}><MenuBack />{children}</MantineMenu>;
}
Menu.Target = MantineMenu.Target;
Menu.Dropdown = MantineMenu.Dropdown;
Menu.Item = MantineMenu.Item;
Menu.Label = MantineMenu.Label;
Menu.Divider = MantineMenu.Divider;
Menu.Sub = MantineMenu.Sub;
