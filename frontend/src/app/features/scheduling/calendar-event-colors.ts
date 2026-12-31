import { ECalendarEventType } from '@scheduling/calendar.contract';
import {
  TREATMENT_COLORS,
  TREATMENT_CONTRAST_COLORS,
} from '../../shared/constants/patient-treatments';
import type { ICalendarBusyBlock, ICalendarOccurrence } from './calendar.model';

interface ICalendarEventColors {
  color: string;
  contrastColor: string;
}

export function getCalendarEventColors(
  event:
    | Pick<ICalendarBusyBlock, 'busy'>
    | Pick<ICalendarOccurrence, 'eventType' | 'treatment'>,
  pending = false,
): ICalendarEventColors {
  if ('busy' in event) {
    return { color: 'var(--p-zinc-500, #71717a)', contrastColor: '#fff' };
  }

  const treatment =
    event.eventType === ECalendarEventType.therapy ? event.treatment : null;
  const color = treatment
    ? TREATMENT_COLORS[treatment]
    : 'var(--fc-pulse-event)';
  const contrastColor = treatment
    ? TREATMENT_CONTRAST_COLORS[treatment]
    : 'var(--fc-pulse-event-contrast)';

  return pending
    ? {
        color: `color-mix(in srgb, ${color} 45%, var(--fc-pulse-background))`,
        contrastColor: 'var(--fc-pulse-foreground)',
      }
    : { color, contrastColor };
}
