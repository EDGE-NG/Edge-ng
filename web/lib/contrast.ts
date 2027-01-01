/**
 * WCAG 2.2 contrast maths, used by lib/contrast.test.ts to check Edge's
 * theme colours (issue #114). Plain functions, no DOM.
 *
 * Colours are "#rgb", "#rrggbb" or "rgb()/rgba()". A translucent colour is
 * painted over whatever is under it before the ratio is taken, the way the
 * browser does it.
 */

export type Rgba = [r: number, g: number, b: number, a: number];

export function parseColor(input: string): Rgba {
  const s = input.trim();
  let m = s.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16)).concat(1) as Rgba;
  m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)).concat(1) as Rgba;
  m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(",").map((x) => Number(x.trim()));
    if (p.length >= 3 && p.every((x) => Number.isFinite(x))) return [p[0], p[1], p[2], p[3] ?? 1];
  }
  throw new Error(`Not a colour: ${input}`);
}

/** Give a colour an extra opacity, like Tailwind's `text-ink/70`. */
export function withAlpha(c: Rgba, alpha: number): Rgba {
  return [c[0], c[1], c[2], c[3] * alpha];
}

/** Paint `top` over `under`; the result is opaque when `under` is. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1) as Rgba;
}

export function luminance(c: Rgba): number {
  const [r, g, b] = [c[0], c[1], c[2]].map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Contrast ratio of `fg` on `bg` (1 to 21). Layers in `bg` are listed top
 * first and painted over white if the bottom one is translucent.
 */
export function contrast(fg: Rgba, ...bg: Rgba[]): number {
  let base: Rgba = [255, 255, 255, 1];
  for (const layer of [...bg].reverse()) base = over(layer, base);
  const front = over(fg, base);
  const [hi, lo] = [luminance(front), luminance(base)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Minimums from WCAG 2.2 AA. */
export const AA = {
  /** 1.4.3: normal-size text. */
  text: 4.5,
  /** 1.4.11: icons, chart lines, input borders, focus rings. */
  ui: 3,
} as const;

/**
 * Read the `--color-*` custom properties from the first CSS block whose
 * selector is exactly `selector` (e.g. `@theme`, `.theme-dark`).
 */
export function readColorTokens(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No "${selector} {" block in the stylesheet`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const m of body.matchAll(/--color-([\w-]+):\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}
