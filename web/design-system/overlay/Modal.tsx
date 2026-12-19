import { Modal as MantineModal, type ModalProps } from "@mantine/core";
import { useBackToClose } from "./use-back-to-close.ts";

export function Modal({ onBack, backDisabled, ...props }: ModalProps & { onBack?: () => void; backDisabled?: boolean }) {
  useBackToClose(props.opened, () => {
    if (!backDisabled && props.closeOnEscape !== false) (onBack ?? props.onClose)();
  }, true);
  return <MantineModal {...props} />;
}
Modal.Stack = MantineModal.Stack;
