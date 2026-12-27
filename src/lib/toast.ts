// Toast notifications: which one is showing, and the outline it is drawn with.
import { useSyncExternalStore } from 'react';

export type ToastState = 'success' | 'error' | 'warning' | 'info';
export type ToastOptions = { state: ToastState; title: string; description?: string };
export type Toast = ToastOptions & { id: number };

/** Height of the closed pill. */
export const TOAST_HEIGHT = 48;
/** The same corner radius as the cards (rounded-2xl). */
export const TOAST_RADIUS = 16;

let current: Toast | null = null;
let lastId = 0;
const listeners = new Set<() => void>();

function setCurrent(toast: Toast | null): void {
  current = toast;
  listeners.forEach((listener) => listener());
}

/** Shows a toast in place of any other. The title is logged, so keep personal data in the description. */
export function showToast(options: ToastOptions): number {
  lastId += 1;
  console.log(`[toast] ${options.state}: ${options.title}`);
  setCurrent({ ...options, id: lastId });
  return lastId;
}

/** Removes the toast with this id, or whichever is showing when no id is given. */
export function dismissToast(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return;
  setCurrent(null);
}

export function getToast(): Toast | null {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useToast(): Toast | null {
  return useSyncExternalStore(subscribe, getToast);
}

/**
 * The SVG path of a toast in a box `width` wide. At progress 0 it is a centred pill. As progress goes
 * to 1 a body grows below it to the full width, joined to the pill by inward curves.
 * The spring may pass 1: the body then gets a little taller but never wider than the box.
 */
export function toastShape(width: number, pillWidth: number, contentHeight: number, progress: number): string {
  'worklet';
  const radius = TOAST_RADIUS;
  const grown = Math.max(0, progress);
  const depth = contentHeight * grown;
  const side = ((width - pillWidth) / 2) * Math.min(grown, 1);
  const left = (width - pillWidth) / 2;
  const right = left + pillWidth;
  const bottom = TOAST_HEIGHT + depth;

  // Curve sizes shrink while the body is still too small to hold them.
  const inward = Math.min(radius, side / 2, depth / 2);
  const outer = Math.max(0, Math.min(radius, side - inward, depth - radius));
  // Bottom corners: full on the closed pill, then no taller than the wall of the new body, so no spikes.
  const end = Math.min(radius, Math.max(depth - outer, radius - 2 * side));
  const bodyLeft = left - side;
  const bodyRight = right + side;

  return [
    `M${left},${radius}`,
    `Q${left},0 ${left + radius},0`,
    `L${right - radius},0`,
    `Q${right},0 ${right},${radius}`,
    `L${right},${TOAST_HEIGHT - inward}`,
    `Q${right},${TOAST_HEIGHT} ${right + inward},${TOAST_HEIGHT}`,
    `L${bodyRight - outer},${TOAST_HEIGHT}`,
    `Q${bodyRight},${TOAST_HEIGHT} ${bodyRight},${TOAST_HEIGHT + outer}`,
    `L${bodyRight},${bottom - end}`,
    `Q${bodyRight},${bottom} ${bodyRight - end},${bottom}`,
    `L${bodyLeft + end},${bottom}`,
    `Q${bodyLeft},${bottom} ${bodyLeft},${bottom - end}`,
    `L${bodyLeft},${TOAST_HEIGHT + outer}`,
    `Q${bodyLeft},${TOAST_HEIGHT} ${bodyLeft + outer},${TOAST_HEIGHT}`,
    `L${left - inward},${TOAST_HEIGHT}`,
    `Q${left},${TOAST_HEIGHT} ${left},${TOAST_HEIGHT - inward}`,
    'Z',
  ].join(' ');
}
