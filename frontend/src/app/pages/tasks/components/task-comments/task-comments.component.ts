import { FieldErrorDirective } from '../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../shared/forms/required-label.directive';
import { StandardFormDirective } from '../../../../shared/forms/standard-form.directive';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, type OnInit, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { LocalizedDatePipe } from '../../../../core/i18n/localized-date.pipe';
import { UserService } from '../../../../core/services/user.service';
import {
  type ITaskComment,
  TaskCommentsService,
} from './task-comments.service';

interface ITaskCommentForm {
  body: FormControl<string>;
}

@Component({
  selector: 'app-task-comments',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    TranslocoPipe,
    ButtonModule,
    TextareaModule,
    LocalizedDatePipe,
  ],
  providers: [TaskCommentsService],
  templateUrl: './task-comments.component.html',
  styleUrl: './task-comments.component.css',
})
export class TaskCommentsComponent implements OnInit {
  // Preview context.
  readonly taskId = input.required<string>();
  protected readonly currentUserId = computed(
    () => this.userService.currentUser()?.id,
  );

  // Comment list and requests.
  protected readonly comments = signal<ITaskComment[]>([]);
  protected readonly loadingComments = signal(false);
  protected readonly commentsLoadFailed = signal(false);
  protected readonly savingComment = signal(false);
  protected readonly commentError = signal<string | null>(null);

  // Editor and delete confirmation.
  protected readonly editor = signal<{ comment: ITaskComment | null } | null>(
    null,
  );
  protected readonly deletingCommentId = signal<string | null>(null);
  protected readonly commentForm = this.createCommentForm();

  constructor(
    private readonly taskCommentsService: TaskCommentsService,
    private readonly userService: UserService,
  ) {}

  ngOnInit(): void {
    void this.loadTaskComments();
  }

  protected async loadTaskComments(): Promise<void> {
    this.loadingComments.set(true);
    this.commentsLoadFailed.set(false);
    try {
      this.comments.set(
        await this.taskCommentsService.getTaskComments(this.taskId()),
      );
    } catch {
      this.commentsLoadFailed.set(true);
    } finally {
      this.loadingComments.set(false);
    }
  }

  protected openCommentEditor(comment: ITaskComment | null = null): void {
    this.commentError.set(null);
    this.commentForm.reset({ body: comment?.body ?? '' });
    this.editor.set({ comment });
  }

  protected confirmCommentDeletion(commentId: string): void {
    this.commentError.set(null);
    this.deletingCommentId.set(commentId);
  }

  protected closeCommentAction(): void {
    this.editor.set(null);
    this.deletingCommentId.set(null);
    this.commentError.set(null);
  }

  protected submitTaskComment(): Promise<void> {
    const editor = this.editor();
    if (!editor || this.commentForm.invalid) return Promise.resolve();

    const taskId = this.taskId();
    const body = this.commentForm.controls.body.value.trim();
    const comment = editor.comment;
    return this.saveComment(
      () =>
        comment
          ? this.taskCommentsService.updateTaskComment(taskId, comment.id, body)
          : this.taskCommentsService.createTaskComment(taskId, body),
      'tasks.commentSaveFailed',
    );
  }

  protected deleteTaskComment(commentId: string): Promise<void> {
    return this.saveComment(
      () =>
        this.taskCommentsService.deleteTaskComment(this.taskId(), commentId),
      'tasks.commentDeleteFailed',
    );
  }

  private createCommentForm(): FormGroup<ITaskCommentForm> {
    return new FormGroup({
      body: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.pattern(/\S/),
          Validators.maxLength(20000),
        ],
      }),
    });
  }

  private async saveComment(
    action: () => Promise<void>,
    errorKey: string,
  ): Promise<void> {
    if (this.savingComment()) return;

    this.savingComment.set(true);
    this.commentError.set(null);
    try {
      await action();
      this.closeCommentAction();
      await this.loadTaskComments();
    } catch {
      this.commentError.set(errorKey);
    } finally {
      this.savingComment.set(false);
    }
  }
}
