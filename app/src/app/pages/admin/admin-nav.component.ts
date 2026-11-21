import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
@Component({
    selector: 'app-admin-nav', imports: [RouterLink, RouterLinkActive], template: `@if (auth.isOperator?.()) { <p class="ui-label">{{ auth.getCurrentDisplayName?.() || 'Cuisine' }} — Operator</p> }<nav class="admin-nav" aria-label="Admin navigation">@if (auth.isAdmin()) {<a routerLink="/admin/accounts" routerLinkActive="active">Accounts</a>}<a routerLink="/admin/ai/recipes" routerLinkActive="active">AI generation</a>@if (auth.isAdmin()) {<a routerLink="/admin/publication" routerLinkActive="active">Publishing</a><a routerLink="/admin/recipes" routerLinkActive="active">Recipe management</a><a routerLink="/admin/create-recipe" routerLinkActive="active">Create recipe</a><a routerLink="/admin/my-recipes" routerLinkActive="active">My recipes</a>}<a routerLink="/admin/comments" routerLinkActive="active">Comments</a><a routerLink="/admin/reviews" routerLinkActive="active">Ratings</a>@if (auth.isAdmin()) {<a routerLink="/admin/categories" routerLinkActive="active">Categories</a><a routerLink="/admin/cuisines" routerLinkActive="active">Cuisines</a><a routerLink="/admin/regions" routerLinkActive="active">Regions</a>}</nav>`, changeDetection: ChangeDetectionStrategy.Eager,
 styles: [`.admin-nav{display:flex;gap:.5rem;overflow:auto;padding:.75rem;border:1px solid var(--color-border);border-radius:var(--radius-lg);background:rgba(251,250,244,.9)}.admin-nav a{white-space:nowrap;padding:.45rem .7rem;border-radius:var(--radius-pill);color:var(--color-forest-900);text-decoration:none;font-weight:700}.admin-nav a.active{background:var(--color-forest-900);color:white}`]
})
export class AdminNavComponent {
  constructor(public auth: AuthService) {}
}
