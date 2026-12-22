import { useId } from "react";

// Decorative contour lines are static. Keep their geometry out of session updates.
const lines = Array.from({ length: 25 }, (_, n) => {
  let d = "";
  for (let x = 0; x <= 260; x += 2) {
    const y = 103 + n * 1.68 + Math.sin(x / 42 + n * .107) * 13 + Math.sin(x / 25 - n * .046 - 1.1) * (7 + n * .135) + Math.sin(x / 75 + n * .11) * 10;
    d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return <path key={n} d={d} />;
});

export function TideLines() {
  const id = useId();
  return <svg className="management-tide" viewBox="0 0 260 185" aria-hidden="true">
    <defs>
      <radialGradient id={`${id}-moon`}><stop stopColor="currentColor" stopOpacity=".13" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></radialGradient>
      <linearGradient id={`${id}-tide`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".45" /><stop offset="1" stopColor="currentColor" stopOpacity=".07" /></linearGradient>
    </defs>
    <circle cx="163" cy="62" r="58" fill={`url(#${id}-moon)`} />
    <circle cx="163" cy="62" r="12" fill="currentColor" opacity=".38" />
    <g stroke={`url(#${id}-tide)`} strokeWidth=".65" fill="none" opacity=".74">{lines}</g>
  </svg>;
}
