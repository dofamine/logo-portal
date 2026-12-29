import { EActivity, EPatientStatus } from '@prisma-shared/enums';

export const MAX_TREATMENT_GROUPS = 100;
export const TREATMENT_MONTHLY_COUNT = { min: 0, max: 20 } as const;

export const ACTIVITY_LABELS = {
  [EActivity.student]: 'ui.student',
  [EActivity.work]: 'ui.working',
  [EActivity.none]: 'ui.none',
} satisfies Record<EActivity, string>;

export const ACTIVITY_OPTIONS = Object.values(EActivity).map((value) => ({
  label: ACTIVITY_LABELS[value],
  value,
}));

export const PATIENT_STATUS_SEVERITY = {
  active: 'success',
  pending: 'warn',
  deactivated: 'secondary',
} as const satisfies Record<EPatientStatus, string>;

export const PATIENT_STATUS_OPTIONS = [
  { label: 'ui.active', value: EPatientStatus.active },
  { label: 'ui.pending', value: EPatientStatus.pending },
  { label: 'ui.deactivated', value: EPatientStatus.deactivated },
];
