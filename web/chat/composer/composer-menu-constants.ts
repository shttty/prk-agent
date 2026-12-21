// On phones the menu slides from the viewport edge instead of following its trigger.
export const COMPOSER_SHEET = {
  withOverlay: true,
  overlayProps: { backgroundOpacity: 0.2 },
  floatingStrategy: "fixed",
  transitionProps: { transition: "slide-up" },
  middlewares: { flip: false, shift: false },
  classNames: { dropdown: "pi-composer-sheet" },
  styles: { dropdown: { position: "fixed", top: "auto", bottom: 0, left: 0, width: "100%" } },
} as const;
