// Runs due automations and says what was added.
import { formatMoney, toDateKey } from './finance';
import { getCategories, getSettings, runAutomations } from './store';
import { showToast } from './toast';

export function addDuePayments(): void {
  try {
    const added = runAutomations(toDateKey(new Date()));
    if (!added.length) return;
    const total = added.reduce((sum, t) => sum + t.amountCents, 0);
    const name = getCategories().find((c) => c.id === added[0].categoryId)?.name ?? 'Income';
    showToast({
      state: 'success',
      title: added.length === 1 ? `${name} added` : `${added.length} payments added`,
      description: formatMoney(total, getSettings().currency),
    });
  } catch (problem) {
    console.error('[automations] run failed:', (problem as Error).message);
  }
}
