import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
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
  private readonly authService = inject(MenuAuthorizationService);
  private readonly messages = inject(MessageService);

  readonly roles = signal<AppRole[]>([]);
  readonly items = signal<MenuItem[]>([]);
  readonly roleId = signal<string | null>(null);
  /** Leaf pkids the selected role may see. */
  readonly checked = signal<ReadonlySet<number>>(new Set());
  readonly saving = signal(false);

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
    this.roleService.getAll().subscribe({
      next: (rows) => this.roles.set(rows),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得角色' }),
    });
    this.menuItemService.getAll().subscribe({
      next: (rows) => this.items.set(rows),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得選單項目' }),
    });
  }

  selectRole(roleId: string | null): void {
    this.roleId.set(roleId);
    this.checked.set(new Set());
    // A slow reply for the previous role must not overwrite the current one.
    this.grantsSub?.unsubscribe();
    if (!roleId) return;
    this.grantsSub = this.authService.get(roleId).subscribe({
      next: (res) => this.checked.set(new Set(res.menuItemIds)),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得此角色的授權' }),
    });
  }

  isChecked(pkid: number): boolean {
    return this.checked().has(pkid);
  }

  toggle(pkid: number, on: boolean): void {
    const next = new Set(this.checked());
    if (on) next.add(pkid);
    else next.delete(pkid);
    this.checked.set(next);
  }

  save(): void {
    const roleId = this.roleId();
    if (!roleId) return;
    this.saving.set(true);
    this.authService.save(roleId, [...this.checked()]).subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: roleId });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 400 || err.status === 404 ? (err.error?.message ?? '資料有誤') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }
}
