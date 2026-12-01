export type PhaseLike = { status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'; weight: number };

/** Overall completion %: completed phases count fully, in-progress count half, weighted. */
export function completionPercent(phases: PhaseLike[]): number {
  const total = phases.reduce((s, p) => s + Math.max(p.weight, 0), 0);
  if (total === 0) return 0;
  const done = phases.reduce((s, p) => {
    const w = Math.max(p.weight, 0);
    return s + (p.status === 'COMPLETED' ? w : p.status === 'IN_PROGRESS' ? w * 0.5 : 0);
  }, 0);
  return Math.round((done / total) * 100);
}

export const DEFAULT_PHASES = ['Site Preparation', 'Foundation', 'Framing', 'MEP Rough-in', 'Finishes', 'Handover'];

/** Move item at `from` to `to`, returning a new array. */
export function reorder<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return items.slice();
  const copy = items.slice();
  const [it] = copy.splice(from, 1);
  copy.splice(to, 0, it);
  return copy;
}

export function isHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v);
}

/** "#rrggbb" -> "r g b" for use in rgb(var(--x) / alpha). */
export function hexToRgbTriplet(hex: string): string {
  const h = isHexColor(hex) ? hex : '#000000';
  return `${parseInt(h.slice(1, 3), 16)} ${parseInt(h.slice(3, 5), 16)} ${parseInt(h.slice(5, 7), 16)}`;
}

/** Pick black/white text for readable contrast on the given background. */
export function readableTextTriplet(hex: string): string {
  const [r, g, b] = hexToRgbTriplet(hex).split(' ').map(Number);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '15 23 42' : '255 255 255';
}
