// The desktop app sends no payday notifications. Automations still add the money when it opens.
export function syncPaydayNotifications(): Promise<void> {
  return Promise.resolve();
}

export async function allowPaydayNotifications(): Promise<void> {}
