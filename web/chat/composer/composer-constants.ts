import { t } from "../../i18n/assemble-i18n.ts";

export const MAX_TEXT = 262144;

export const QUEUE_LABELS = {
  get steer() { return t("composer.queue.steer"); },
  get followUp() { return t("composer.queue.followUp"); },
};

export const QUEUE_SHORT = { steer: "composer.queue.shortSteer", followUp: "composer.queue.shortFollowUp" } as const;
