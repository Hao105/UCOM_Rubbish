import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { ToastModule } from 'primeng/toast';
import { AuthService } from './core/auth/auth.service';
import { MenuNode } from './core/models/menu.model';
import { MenuService } from './core/services/menu.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly menuService = inject(MenuService);

  protected readonly appName = 'CMS';
  protected readonly collapsed = signal(false);
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly userName = computed(() => this.auth.profile()?.userName ?? '');

  /** Sidebar tree for the signed-in user, loaded from GET /api/menu/me. Empty while signed out. */
  protected readonly menu = signal<MenuNode[]>([]);

  /** Groups the user has collapsed. Groups are open by default. */
  protected readonly closedGroups = signal<Set<number>>(new Set());

  /** Cancels a menu request still in flight, so a late reply cannot show the previous user's menu. */
  private menuRequest?: Subscription;

  private readonly menuLoader = effect(() => {
    this.menuRequest?.unsubscribe();
    this.menuRequest = undefined;
    if (this.isAuthenticated()) {
      this.menuRequest = this.menuService.me().subscribe({
        next: (tree) => this.menu.set(tree),
        error: () => this.menu.set([]),
      });
    } else {
      this.menu.set([]);
    }
  });

  /** Display form used throughout the menu: 中文 English. */
  protected nodeLabel(node: MenuNode): string {
    return `${node.labelZh} ${node.labelEn}`;
  }

  protected isOpen(group: MenuNode): boolean {
    return !this.closedGroups().has(group.pkid);
  }

  protected toggleGroup(group: MenuNode): void {
    this.closedGroups.update((s) => {
      const next = new Set(s);
      if (next.has(group.pkid)) {
        next.delete(group.pkid);
      } else {
        next.add(group.pkid);
      }
      return next;
    });
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
