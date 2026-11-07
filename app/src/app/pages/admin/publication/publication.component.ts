import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Recipe } from '../../../models/recipe.model';
import { RecipeService } from '../../../services/recipe.service';
import { AdminNavComponent } from '../admin-nav.component';

@Component({
  imports: [FormsModule, RouterLink, AdminNavComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<section class="page-shell"><app-admin-nav></app-admin-nav><h1>Recipe publishing</h1>
    <label>Status <select [(ngModel)]="status" (change)="page=1; load()"><option value="Draft">Draft</option><option value="Published">Published</option></select></label>
    @if (error) { <p role="alert">{{error}}</p> }
    @if (loading) { <p>Loading…</p> }
    @for (recipe of recipes; track recipe.id) { <article><h2><a [routerLink]="['/recipes',recipe.id]">{{recipe.title}}</a></h2><p>{{status}}</p>
      <a [routerLink]="['/recipes',recipe.id]" [queryParams]="{edit:true}">Edit</a>
      <button type="button" (click)="change(recipe)" [disabled]="loading">{{status === 'Draft' ? 'Publish' : 'Unpublish'}}</button></article> }
    <button type="button" (click)="page=page-1; load()" [disabled]="page <= 1 || loading">Previous</button>
    <span> Page {{page}} of {{totalPages || 1}} </span><button type="button" (click)="page=page+1; load()" [disabled]="page >= totalPages || loading">Next</button></section>`
})
export class PublicationComponent implements OnInit {
  status: 'Draft' | 'Published' = 'Draft'; recipes: Recipe[] = []; page = 1; totalPages = 0; error = ''; loading = false;
  constructor(private service: RecipeService) {}
  ngOnInit(): void { this.load(); }
  load(): void { this.loading = true; this.error = ''; this.service.getAdminRecipes(this.status, this.page).subscribe({ next: result => { this.recipes = result.items; this.totalPages = result.totalPages; this.loading = false; }, error: err => { this.error = err.error?.message || 'Unable to load recipes.'; this.loading = false; } }); }
  change(recipe: Recipe): void { this.loading = true; this.error = ''; const request = this.status === 'Draft' ? this.service.publish(recipe.id) : this.service.unpublish(recipe.id); request.subscribe({ next: () => this.load(), error: err => { this.error = err.error?.message || 'Unable to update publication status.'; this.loading = false; } }); }
}
