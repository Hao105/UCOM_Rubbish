import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription, forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { AppRole } from '../../../core/models/app-role.model';
import { MenuItem } from '../../../core/models/menu-item.model';
import { AppRoleService } from '../../../core/services/app-role.service';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { MenuAuthorizationService } from '../../../core/services/menu-authorization.service';

@Component({
  selector: 'app-menu-authorization',
  imports: [FormsModule, ButtonModule, CheckboxModule, SelectModule],
  templateUrl: './menu-authorization.html',
  styleUrl: './menu-authorization.scss',
})
export class MenuAuthorizationPage implements OnInit {
  private readonly roleService = inject(AppRoleService);
  private readonly menuItemService = inject(MenuItemService);
  private readonly grantsService = inject(MenuAuthorizationService);
  private readonly messages = inject(MessageService);

  readonly roles = signal<AppRole[]>([]);
  readonly items = signal<MenuItem[]>([]);
  readonly roleId = signal<string | null>(null);
  /** Leaf pkids the selected role may see. */
  readonly checked = signal<ReadonlySet<number>>(new Set());
  /** Where the selected role's grants stand. Only 'ready' may be edited or saved: saving replaces the whole set. */
  readonly grantsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly saving = signal(false);
  readonly canEdit = computed(() => this.grantsStatus() === 'ready' && !this.saving());

  /** Only leaves (items with a route) are grantable, grouped under their top-level group. */
  readonly groups = computed(() => {
    const all = this.items();
    return all
      .filter((i) => i.parentId === null && i.route === null)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((group) => ({
        group,
        leaves: all
          .filter((i) => i.parentId === group.pkid && i.route !== null)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      }))
      .filter((g) => g.leaves.length > 0);
  });

  private grantsSub?: Subscription;

  ngOnInit(): void {
    forkJoin({ roles: this.roleService.getAll(), items: this.menuItemService.getAll() }).subscribe({
      next: ({ roles, items }) => {
        this.roles.set(roles);
        this.items.set(items);
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得角色或選單項目' }),
    });
  }

  selectRole(roleId: string | null): void {
    // The role select is disabled while saving; switching back would show grants read before the save finished.
    if (this.saving()) return;
    this.roleId.set(roleId);
    this.loadGrants();
  }

  /** Loads the selected role's grants; also the retry after a failed load. */
  loadGrants(): void {
    const roleId = this.roleId();
    this.checked.set(new Set());
    // A slow reply for the previous role must not overwrite the current one.
    this.grantsSub?.unsubscribe();
    if (!roleId) {
      this.grantsStatus.set('idle');
      return;
    }
    this.grantsStatus.set('loading');
    this.grantsSub = this.grantsService.get(roleId).subscribe({
      next: (res) => {
        this.checked.set(new Set(res.menuItemIds));
        this.grantsStatus.set('ready');
      },
      error: () => this.grantsStatus.set('error'),
    });
  }

  isChecked(pkid: number): boolean {
    return this.checked().has(pkid);
  }

  toggle(pkid: number, on: boolean): void {
    if (!this.canEdit()) return;
    const next = new Set(this.checked());
    if (on) next.add(pkid);
    else next.delete(pkid);
    this.checked.set(next);
  }

  save(): void {
    const roleId = this.roleId();
    if (!roleId || !this.canEdit()) return;
    this.saving.set(true);
    this.grantsService.save(roleId, [...this.checked()]).subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: roleId });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = [400, 404, 409].includes(err.status) ? (err.error?.message ?? '資料有誤') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }
}
