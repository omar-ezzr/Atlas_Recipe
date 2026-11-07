
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { Recipe } from '../../models/recipe.model';
import { PublicUserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';
import { UserProfileService } from '../../services/user-profile.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { RecipeCardComponent } from '../../shared/components/recipe-card/recipe-card.component';

@Component({
    selector: 'app-profile',
    imports: [RouterModule, EmptyStateComponent, RecipeCardComponent],
    templateUrl: './profile.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  profile?: PublicUserProfile;
  recipes: Recipe[] = [];
  isLoading = true;
  savedIds = new Set<string>();
  busySavedIds = new Set<string>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private profileService: UserProfileService,
    private favorites: FavoriteService,
    public auth: AuthService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.favorites.getMine().subscribe({ next: items => this.savedIds = new Set(items.map(item => item.recipeId)), error: () => this.toastr.error('Failed to load saved recipes') });
    }
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (!id) {
        this.router.navigate(['/recipes']);
        return;
      }

      this.loadProfile(id);
    });
  }

  get isOwnProfile(): boolean {
    return !!this.profile && this.auth.getCurrentUserId() === this.profile.id;
  }

  loadProfile(id: string): void {
    this.isLoading = true;
    this.profileService.getProfile(id).subscribe({
      next: profile => {
        this.profile = profile;
        this.isLoading = false;
        this.loadRecipes(profile.id);
      },
      error: () => {
        this.toastr.error('Profile was not found');
        this.isLoading = false;
      }
    });
  }

  loadRecipes(id: string): void {
    this.profileService.getRecipes(id).subscribe({
      next: result => this.recipes = result.items,
      error: () => this.toastr.error('Failed to load profile recipes')
    });
  }

  toggleFavorite(recipe: Recipe): void {
    if (this.busySavedIds.has(recipe.id)) return;
    const saved = this.savedIds.has(recipe.id);
    this.busySavedIds.add(recipe.id);
    const request = saved ? this.favorites.remove(recipe.id) : this.favorites.add(recipe.id);
    request.subscribe({
      next: () => { if (saved) this.savedIds.delete(recipe.id); else this.savedIds.add(recipe.id); this.busySavedIds.delete(recipe.id); },
      error: () => { this.busySavedIds.delete(recipe.id); this.toastr.error('Failed to update saved recipe'); }
    });
  }

  trackRecipe(_index: number, recipe: Recipe): string {
    return recipe.id;
  }

}
