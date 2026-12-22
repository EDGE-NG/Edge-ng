import { useId } from "react";

/**
 * The Edge mark (three tilted bars, lime → emerald), identical to the
 * homepage's #edge-mark symbol. Gradient ids are unique per instance so
 * several marks can share a page.
 *
 * The bar numbers live here only. `edgeMarkSvg` turns them into plain markup
 * for pages that return an HTML string, such as the maintenance page.
 */
const VIEW_BOX = "16.5 -16.8 265.5 217.5";
const BAR_RADIUS = 25;
const STOPS: [string, string][] = [
  ["0", "#e6ff5a"],
  [".45", "#5ef088"],
  ["1", "#0a5c3e"],
];
const BARS = [
  { x: 84, y: 8, width: 180, height: 50, x1: 264, x2: 84 },
  { x: 50, y: 67, width: 174, height: 50, x1: 224, x2: 50 },
  { x: 16, y: 126, width: 248, height: 50, x1: 264, x2: 16 },
];

/** Same mark as the component, as an SVG string for plain HTML answers. */
export function edgeMarkSvg(className: string, idPrefix: string) {
  const gradients = BARS.map((bar, i) => {
    const stops = STOPS.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}" />`).join("");
    return `<linearGradient id="${idPrefix}${i}" gradientUnits="userSpaceOnUse" x1="${bar.x1}" y1="0" x2="${bar.x2}" y2="0">${stops}</linearGradient>`;
  }).join("");
  const bars = BARS.map(
    (bar, i) =>
      `<rect x="${bar.x}" y="${bar.y}" width="${bar.width}" height="${bar.height}" rx="${BAR_RADIUS}" fill="url(#${idPrefix}${i})" />`
  ).join("");
  return `<svg viewBox="${VIEW_BOX}" class="${className}" aria-hidden="true"><defs>${gradients}</defs><g transform="rotate(-9 140 92)">${bars}</g></svg>`;
}

export default function EdgeMark({ className = "h-7 w-8" }: { className?: string }) {
  const id = useId().replace(/[:_]/g, "");
  const stops = (
    <>
      {STOPS.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </>
  );
  return (
    <svg viewBox={VIEW_BOX} className={className} aria-hidden="true">
      <defs>
        {BARS.map((bar, i) => (
          <linearGradient
            key={i}
            id={`${id}${i}`}
            gradientUnits="userSpaceOnUse"
            x1={bar.x1}
            y1="0"
            x2={bar.x2}
            y2="0"
          >
            {stops}
          </linearGradient>
        ))}
      </defs>
      <g transform="rotate(-9 140 92)">
        {BARS.map((bar, i) => (
          <rect
            key={i}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={BAR_RADIUS}
            fill={`url(#${id}${i})`}
          />
        ))}
      </g>
    </svg>
  );
}
