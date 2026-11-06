
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { Recipe } from '../../models/recipe.model';
import { PublicUserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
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

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private profileService: UserProfileService,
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

  trackRecipe(_index: number, recipe: Recipe): string {
    return recipe.id;
  }

}
