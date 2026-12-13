export type ShikiScheme = "dark" | "light";
export type ShikiLine = readonly { from: number; to: number; color: string }[];
export type ShikiSnapshot = {
  revision: number;
  lines: readonly ShikiLine[];
  foreground: string;
  background: string;
};
