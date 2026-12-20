export type TPatientAction = 'activate' | 'deactivate' | 'deletePatient';

export const PATIENT_ACTIONS = {
  activate: {
    label: 'ui.activate', title: 'ui.activatePatient', icon: 'pi pi-check',
    message: 'ui.markThisPatientAsActive',
  },
  deactivate: {
    label: 'ui.deactivate', title: 'ui.deactivatePatient', icon: 'pi pi-ban',
    message: 'ui.markThisPatientAsDeactivated',
  },
  deletePatient: {
    label: 'ui.deletePatient', title: 'ui.deletePatient', icon: 'pi pi-trash',
    message: 'ui.confirmPatientDeletion',
  },
} satisfies Record<TPatientAction, { label: string; title: string; icon: string; message: string }>;
