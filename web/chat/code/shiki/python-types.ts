export type PythonScheme = "dark" | "light";
export type PythonLine = readonly { from: number; to: number; color: string }[];
export type PythonSnapshot = {
  revision: number;
  lines: readonly PythonLine[];
  foreground: string;
  background: string;
};
