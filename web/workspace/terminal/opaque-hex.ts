// xterm accepts only opaque #RRGGBB decoration colours.
export const opaqueHex = (value: string) => {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return undefined;
  context.fillStyle = value;
  return /^#[0-9a-f]{6}$/iu.test(context.fillStyle) ? context.fillStyle : undefined;
};
