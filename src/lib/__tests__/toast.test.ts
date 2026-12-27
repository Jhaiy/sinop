import { dismissToast, getToast, showToast, TOAST_HEIGHT, toastShape } from '@/lib/toast';

beforeEach(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
afterEach(() => {
  dismissToast();
  jest.restoreAllMocks();
});

/** The smallest box around every point written in the path. */
function bounds(path: string) {
  const points = [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((match) => [Number(match[1]), Number(match[2])]);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('toast store', () => {
  it('shows one toast, replaced by the next', () => {
    showToast({ state: 'success', title: 'First' });
    showToast({ state: 'error', title: 'Second' });
    expect(getToast()).toEqual(expect.objectContaining({ state: 'error', title: 'Second' }));
  });

  it('does not let an old toast dismiss a newer one', () => {
    const first = showToast({ state: 'success', title: 'First' });
    const second = showToast({ state: 'success', title: 'Second' });
    dismissToast(first);
    expect(getToast()?.id).toBe(second);
    dismissToast(second);
    expect(getToast()).toBeNull();
  });

  it('does not log the description, which can hold amounts', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    showToast({ state: 'success', title: 'Expense added', description: 'S$ 12.50' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('12.50');
  });
});

describe('toast shape', () => {
  it('is a centred pill when closed', () => {
    expect(bounds(toastShape(350, 150, 60, 0))).toEqual({ left: 100, right: 250, top: 0, bottom: TOAST_HEIGHT });
  });

  it('spans the full width when open', () => {
    expect(bounds(toastShape(350, 150, 60, 1))).toEqual({ left: 0, right: 350, top: 0, bottom: TOAST_HEIGHT + 60 });
  });

  it('stays a valid path through the whole spring, including overshoot', () => {
    for (let progress = -0.1; progress <= 1.2; progress += 0.01) {
      const path = toastShape(350, 340, 60, progress);
      expect(path).not.toMatch(/NaN|Infinity|undefined/);
      expect(bounds(path).left).toBeGreaterThanOrEqual(0);
      expect(bounds(path).right).toBeLessThanOrEqual(350);
    }
  });
});
