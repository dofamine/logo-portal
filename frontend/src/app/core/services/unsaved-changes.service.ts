import { Injectable, OnDestroy, inject } from '@angular/core';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { firstValueFrom, map, merge, take } from 'rxjs';
import { UnsavedChangesDialogComponent } from '../../shared/components/unsaved-changes-dialog/unsaved-changes-dialog.component';
import { LanguageService } from '../i18n/language.service';

@Injectable()
export class UnsavedChangesService implements OnDestroy {
  private readonly dialogs = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private dialogRef: DynamicDialogRef | null = null;
  private pendingNavigation: Promise<boolean> | null = null;

  canLeave(dirty: boolean, saving: boolean): boolean | Promise<boolean> {
    if (saving) return false;
    if (!dirty) return true;
    if (this.pendingNavigation) return this.pendingNavigation;

    const dialog = this.dialogs.open(UnsavedChangesDialogComponent, {
      header: this.languageService.translate('ui.discardUnsavedChanges'),
      closable: false,
      closeOnEscape: false,
      dismissableMask: false,
      draggable: false,
      modal: true,
      resizable: false,
      width: '28rem',
      style: { maxWidth: '95vw' },
    });
    if (!dialog) return false;

    this.dialogRef = dialog;
    this.pendingNavigation = firstValueFrom(
      merge(dialog.onClose, dialog.onDestroy.pipe(map(() => false))).pipe(
        take(1),
        map((leave) => leave === true),
      ),
    ).finally(() => {
      this.dialogRef = null;
      this.pendingNavigation = null;
    });
    return this.pendingNavigation;
  }

  ngOnDestroy(): void {
    this.dialogRef?.destroy();
  }
}
