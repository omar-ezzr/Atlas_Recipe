import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RecipeComment } from '../../../models/recipe-comment.model';
import { AuthService } from '../../../services/auth.service';
import { CommentService } from '../../../services/comment.service';
import { AuthRequiredService } from '../auth-required-dialog/auth-required-dialog.component';

@Component({
  selector: 'app-feed-comments',
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './feed-comments.component.html',
  styleUrl: './feed-comments.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class FeedCommentsComponent implements OnInit {
  @Input({ required: true }) recipeId!: string;
  @Output() commentCreated = new EventEmitter<void>();

  comments: RecipeComment[] = [];
  content = '';
  page = 0;
  totalPages = 0;
  loading = false;
  loadError = false;
  submitting = false;
  submitError = false;
  private destroyRef = inject(DestroyRef);

  constructor(private commentsService: CommentService, private auth: AuthService, private authRequired: AuthRequiredService) {}

  ngOnInit(): void { this.loadNextPage(); }

  loadNextPage(): void {
    if (this.loading || (this.page > 0 && this.page >= this.totalPages)) return;
    this.loading = true;
    this.loadError = false;
    this.commentsService.getByRecipe(this.recipeId, this.page + 1, 10).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        const ids = new Set(this.comments.map(comment => comment.id));
        for (const comment of result.items) {
          if (!ids.has(comment.id)) { this.comments.push(comment); ids.add(comment.id); }
        }
        this.page = result.page;
        this.totalPages = result.totalPages;
        this.loading = false;
      },
      error: () => { this.loading = false; this.loadError = true; }
    });
  }

  submit(): void {
    const content = this.content.trim();
    if (!content || content.length > 1500 || this.submitting) return;
    if (!this.auth.hasStoredSession()) { this.authRequired.open('comment on recipes'); return; }
    this.submitting = true;
    this.submitError = false;
    this.commentsService.create(this.recipeId, { content }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: comment => {
        this.comments = [comment, ...this.comments.filter(item => item.id !== comment.id)];
        this.content = '';
        this.submitting = false;
        this.commentCreated.emit();
      },
      error: () => {
        this.submitting = false;
        if (this.auth.hasStoredSession()) this.submitError = true;
      }
    });
  }
}
