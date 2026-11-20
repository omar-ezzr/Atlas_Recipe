import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Recipe } from '../../../models/recipe.model';
import { RecipeService } from '../../../services/recipe.service';
import { AdminNavComponent } from '../admin-nav.component';

@Component({
  imports: [FormsModule, RouterLink, AdminNavComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './publication.component.html',
  styleUrl: './publication.component.css'
})
export class PublicationComponent implements OnInit {
  status: 'Draft' | 'Published' = 'Draft';
  recipes: Recipe[] = [];
  page = 1;
  totalPages = 0;
  error = '';
  success = '';
  loading = false;
  confirmingId: string | null = null;

  constructor(private service: RecipeService) {}

  ngOnInit(): void { this.load(); }

  filterChanged(): void {
    this.page = 1;
    this.success = '';
    this.confirmingId = null;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.service.getAdminRecipes(this.status, this.page).subscribe({
      next: result => {
        if (result.items.length === 0 && this.page > 1) {
          this.page--;
          this.load();
          return;
        }
        this.recipes = result.items;
        this.totalPages = result.totalPages;
        this.loading = false;
      },
      error: err => {
        this.error = err.status >= 500 || err.status === 0 ? 'Unable to load recipes. Please try again.' : (err.error?.message || 'Unable to load recipes. Please try again.');
        this.success = '';
        this.loading = false;
      }
    });
  }

  change(recipe: Recipe): void {
    if (this.loading) return;
    if (this.status === 'Published' && this.confirmingId !== recipe.id) {
      this.confirmingId = recipe.id;
      return;
    }
    const publishing = this.status === 'Draft';
    this.loading = true;
    this.error = '';
    this.success = '';
    this.confirmingId = null;
    const request = publishing ? this.service.publish(recipe.id, true) : this.service.unpublish(recipe.id, true);
    request.subscribe({
      next: () => {
        this.success = publishing ? `${recipe.title} was published.` : `${recipe.title} was moved to drafts.`;
        this.load();
      },
      error: err => {
        this.error = err.status >= 500 || err.status === 0 ? 'Unable to update publication status.' : (err.error?.message || 'Unable to update publication status.');
        this.loading = false;
      }
    });
  }
}
