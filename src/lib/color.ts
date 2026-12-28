/**
 * Color maths for the generate_palette tool. Nothing here is specific to MCP.
 *
 * Shades are computed in OKLCH, the color space Tailwind v4 uses. It describes
 * a color by lightness (l), chroma (c, how vivid it is) and hue (h). Unlike in
 * HSL, two colors with the same lightness really do look equally light.
 */
interface Oklch {
  l: number; // 0 (black) to 1 (white)
  c: number; // 0 (gray) to about 0.32 (most vivid sRGB color)
  h: number; // angle in radians
}

type Rgb = [number, number, number];

/**
 * The target look of each shade, modeled on Tailwind's default palette.
 *   lightness: OKLCH lightness of the shade
 *   chroma:    how vivid it is, relative to the most vivid shade
 */
const SHADES = [
  { shade: 50, lightness: 0.975, chroma: 0.06 },
  { shade: 100, lightness: 0.945, chroma: 0.13 },
  { shade: 200, lightness: 0.895, chroma: 0.26 },
  { shade: 300, lightness: 0.82, chroma: 0.46 },
  { shade: 400, lightness: 0.725, chroma: 0.72 },
  { shade: 500, lightness: 0.64, chroma: 0.92 },
  { shade: 600, lightness: 0.56, chroma: 1 },
  { shade: 700, lightness: 0.49, chroma: 0.96 },
  { shade: 800, lightness: 0.425, chroma: 0.8 },
  { shade: 900, lightness: 0.375, chroma: 0.62 },
  { shade: 950, lightness: 0.27, chroma: 0.42 },
];

export interface Scale {
  /** The shade that holds the exact input color. */
  baseShade: number;
  /** Hex value of each shade, e.g. { "50": "#eff6ff", ... }. */
  shades: Record<string, string>;
}

/** Builds a 50-950 scale from a valid 3- or 6-digit hex color. */
export function generateScale(input: string): Scale {
  const hex = normalizeHex(input);
  const base = rgbToOklch(hexToRgb(hex));

  // Find the shade closest in lightness to the input. The input color goes
  // there unchanged, and the other shades are built around it.
  const anchor = SHADES.reduce((best, candidate) =>
    Math.abs(candidate.lightness - base.l) < Math.abs(best.lightness - base.l) ? candidate : best,
  );
  const lightest = SHADES[0].lightness;
  const darkest = SHADES[SHADES.length - 1].lightness;

  const shades: Record<string, string> = {};
  for (const target of SHADES) {
    if (target === anchor) {
      shades[target.shade] = hex;
      continue;
    }
    // Stretch the target lightness so the scale passes exactly through the
    // input color while its two ends stay where they are.
    const end = target.lightness > anchor.lightness ? lightest : darkest;
    const position = (target.lightness - anchor.lightness) / (end - anchor.lightness);

    shades[target.shade] = oklchToHex({
      l: base.l + position * (end - base.l),
      c: base.c * (target.chroma / anchor.chroma),
      h: base.h,
    });
  }

  return { baseShade: anchor.shade, shades };
}

/** "#38F", "38f" and "#3388ff" all become "#3388ff". */
function normalizeHex(input: string): string {
  const digits = input.replace("#", "").toLowerCase();
  return `#${digits.length === 3 ? digits.replace(/./g, "$&$&") : digits}`;
}

/** "#ff0000" -> [1, 0, 0] */
function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

// The conversions below are the standard OKLab formulas by Björn Ottosson:
// https://bottosson.github.io/posts/oklab/

function rgbToOklch(rgb: Rgb): Oklch {
  // Undo the sRGB gamma curve to get linear light values.
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const labA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(labA, labB),
    h: Math.atan2(labB, labA),
  };
}

/** Linear RGB values. They fall outside 0-1 when a screen can't show the color. */
function oklchToLinearRgb({ l: lightness, c, h }: Oklch): Rgb {
  const labA = c * Math.cos(h);
  const labB = c * Math.sin(h);

  const l = (lightness + 0.3963377774 * labA + 0.2158037573 * labB) ** 3;
  const m = (lightness - 0.1055613458 * labA - 0.0638541728 * labB) ** 3;
  const s = (lightness - 0.0894841775 * labA - 1.291485548 * labB) ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function oklchToHex(color: Oklch): string {
  const isDisplayable = (c: number) =>
    oklchToLinearRgb({ ...color, c }).every((v) => v >= -0.0001 && v <= 1.0001);

  // If the color is too vivid for a screen, search for the highest chroma that
  // fits. Clipping the RGB values instead would shift the hue.
  let chroma = color.c;
  if (!isDisplayable(chroma)) {
    let low = 0;
    let high = chroma;
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      if (isDisplayable(middle)) low = middle;
      else high = middle;
    }
    chroma = low;
  }

  const channels = oklchToLinearRgb({ ...color, c: chroma }).map((v) => {
    const linear = Math.min(1, Math.max(0, v));
    // Re-apply the sRGB gamma curve.
    const srgb = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(srgb * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}
