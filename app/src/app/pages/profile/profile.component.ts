
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { Recipe } from '../../models/recipe.model';
import { PublicUserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';
import { AuthRequiredService } from '../../shared/components/auth-required-dialog/auth-required-dialog.component';
import { CuisineService } from '../../services/cuisine.service';
import { Cuisine } from '../../models/cuisine.model';
import { resolveAssetUrl } from '../../core/utils/asset-url.util';
import { API_BASE_URL } from '../../app-api.config';
import { ProfileRecipe, UserProfileService } from '../../services/user-profile.service';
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
  private cuisines = inject(CuisineService);
  private authRequired = inject(AuthRequiredService);
  tab: 'liked' | 'saved' | 'following' = 'liked';
  activity: ProfileRecipe[] = [];
  following: Cuisine[] = [];
  activityLoading = false;
  activityError = false;
  activityPage = 1;
  activityPages = 0;
  activityTotal = 0;
  busyFollowing = new Set<string>();

  selectTab(tab: 'liked' | 'saved' | 'following'): void {
    this.tab = tab;
    this.activityPage = 1;
    this.loadActivity();
  }

  loadActivity(): void {
    this.activityLoading = true;
    this.activityError = false;
    if (this.tab === 'following') {
      this.profileService.getFollowing(this.activityPage).subscribe({ next: result => { this.following = result.items; this.activityTotal = result.total; this.activityPages = result.totalPages; this.activityLoading = false; }, error: () => { this.activityError = true; this.activityLoading = false; } });
      return;
    }
    this.profileService.getActivity(this.tab, this.activityPage).subscribe({ next: result => { this.activity = result.items; this.activityTotal = result.total; this.activityPages = result.totalPages; this.activityLoading = false; }, error: () => { this.activityError = true; this.activityLoading = false; } });
  }

  image(path?: string | null): string { return resolveAssetUrl(path, API_BASE_URL); }
  removeSaved(id: string): void {
    this.favorites.remove(id).subscribe({ next: () => this.loadActivity(), error: () => this.toastr.error('Failed to remove saved recipe') });
  }
  unfollow(id: string): void {
    if (this.busyFollowing.has(id)) return;
    this.busyFollowing.add(id);
    this.cuisines.unfollow(id).subscribe({ next: () => { this.busyFollowing.delete(id); this.loadActivity(); }, error: () => { this.busyFollowing.delete(id); this.toastr.error('Failed to unfollow cuisine'); } });
  }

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
        if (this.isOwnProfile) this.loadActivity();
        else {
          this.loadRecipes(profile.id);
          if (this.auth.isLoggedIn()) this.favorites.getMine().subscribe({ next: items => this.savedIds = new Set(items.map(item => item.recipeId)), error: () => this.toastr.error('Failed to load saved recipes') });
        }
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
    if (!this.auth.hasStoredSession()) { this.authRequired.open('save recipes'); return; }
    if (this.busySavedIds.has(recipe.id)) return;
    const saved = this.savedIds.has(recipe.id);
    this.busySavedIds.add(recipe.id);
    const request = saved ? this.favorites.remove(recipe.id) : this.favorites.add(recipe.id);
    request.subscribe({
      next: () => { if (saved) this.savedIds.delete(recipe.id); else this.savedIds.add(recipe.id); this.busySavedIds.delete(recipe.id); },
      error: () => { this.busySavedIds.delete(recipe.id); if (this.auth.hasStoredSession()) this.toastr.error('Failed to update saved recipe'); }
    });
  }

  trackRecipe(_index: number, recipe: Recipe): string {
    return recipe.id;
  }

}
