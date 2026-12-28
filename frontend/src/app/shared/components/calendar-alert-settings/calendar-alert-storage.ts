export interface ICalendarSoundPreferences {
  enabled: boolean;
  mutedUntil: number;
}

export const defaultSoundPreferences: ICalendarSoundPreferences = {
  enabled: true,
  mutedUntil: 0,
};

export function getCalendarAlertStorageKey(
  userId: string,
  key: 'sound' | 'seen',
): string {
  return `portal-calendar-alert:${userId}:${key}`;
}

export function getCalendarAlertSetting<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? ((JSON.parse(value) as T | null) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function setCalendarAlertSetting(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Alerts can still work for the current tab when storage is unavailable.
  }
}
