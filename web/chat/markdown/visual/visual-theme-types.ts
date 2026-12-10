export type VisualThemeTokens = {
  bg: string;
  surface: string;
  surface2: string;
  codeBg: string;
  selected: string;
  hover: string;
  ink: string;
  ink2: string;
  muted: string;
  faint: string;
  line: string;
  lineStrong: string;
  cardLine: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  ok: string;
  warn: string;
  danger: string;
  radiusSm: string;
  radius: string;
  radiusPill: string;
  synKeyword: string;
  synNumber: string;
  synString: string;
  synType: string;
  synFunction: string;
  synProperty: string;
};

export type VisualThemeSnapshot = {
  key: string;
  scheme: "light" | "dark";
  darkMode: boolean;
  fontUi: string;
  fontMono: string;
  tokens: VisualThemeTokens;
};
