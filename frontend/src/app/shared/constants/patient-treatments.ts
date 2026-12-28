import { ETreatment } from '@prisma-shared/enums';

export const TREATMENT_LABELS = {
  [ETreatment.logo]: 'ui.speechTherapy',
  [ETreatment.tnpm]: 'ui.tnpm',
  [ETreatment.psycotherapia]: 'ui.psychotherapy',
  [ETreatment.tuttoraggio]: 'ui.tuttoraggio',
} as const satisfies Record<ETreatment, string>;

export const TREATMENT_COLORS = {
  [ETreatment.logo]: '#2563eb',
  [ETreatment.tnpm]: '#0d9488',
  [ETreatment.psycotherapia]: '#8b5cf6',
  [ETreatment.tuttoraggio]: '#d97706',
} as const satisfies Record<ETreatment, string>;

export const TREATMENT_CONTRAST_COLORS = {
  [ETreatment.logo]: '#fff',
  [ETreatment.tnpm]: '#000',
  [ETreatment.psycotherapia]: '#000',
  [ETreatment.tuttoraggio]: '#000',
} as const satisfies Record<ETreatment, string>;

export const TREATMENT_OPTIONS = Object.values(ETreatment).map((value) => ({
  label: TREATMENT_LABELS[value],
  color: TREATMENT_COLORS[value],
  value,
}));
