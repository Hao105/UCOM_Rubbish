import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { AuthService } from './core/auth/auth.service';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
}

export interface NavGroup {
  label: string;
  icon: string;
  /** Show the group only to users holding one of these roles. Omit for everyone. */
  roles?: string[];
  items: NavItem[];
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly appName = 'CMS';
  protected readonly collapsed = signal(false);
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly userName = computed(() => this.auth.profile()?.userName ?? '');

  /** Sidebar nav groups: add new features under the appropriate group. */
  protected readonly navGroups: NavGroup[] = [
    {
      label: '系統管理 Admin',
      icon: 'pi pi-shield',
      roles: ['Admin'],
      items: [
        { label: '角色 AppRole', icon: 'pi pi-id-card', route: '/app-roles' },
        { label: '上架狀態 PublishStatus', icon: 'pi pi-flag', route: '/publish-statuses' }, { label: '使用者 AppUser', icon: 'pi pi-users', route: '/app-users' },
      ],
    },
    {
      label: '課程管理 Course',
      icon: 'pi pi-book',
      items: [{ label: '原廠 Partner', icon: 'pi pi-building', route: '/partners' }, { label: '課程群組 CourseGroup', icon: 'pi pi-th-large', route: '/course-groups' }, { label: '課程 Course', icon: 'pi pi-graduation-cap', route: '/courses' }],
    },
    {
      label: '首頁 Home',
      icon: 'pi pi-home',
      items: [{ label: '上稿作業 FeaturedPromoItem', icon: 'pi pi-megaphone', route: '/featured-promo-items' }],
    },
  ];

  protected readonly visibleNavGroups = computed(() => {
    const roles = this.auth.roles();
    return this.navGroups.filter((g) => !g.roles || g.roles.some((r) => roles.includes(r)));
  });

  protected readonly openGroups = signal<Set<string>>(new Set(this.navGroups.map((g) => g.label)));

  protected toggleGroup(label: string): void {
    this.openGroups.update((s) => {
      const next = new Set(s);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
