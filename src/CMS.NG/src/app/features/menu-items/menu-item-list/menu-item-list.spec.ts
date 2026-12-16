import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MenuItemList } from './menu-item-list';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { MenuItem } from '../../../core/models/menu-item.model';

describe('MenuItemList', () => {
  let fixture: ComponentFixture<MenuItemList>;
  let component: MenuItemList;
  let service: jasmine.SpyObj<MenuItemService>;

  const rows: MenuItem[] = [
    { pkid: 1, parentId: null, labelEn: 'Course', labelZh: '課程管理', route: null, icon: 'pi pi-book', sortOrder: 20, isActive: true },
    { pkid: 2, parentId: 1, labelEn: 'Courses', labelZh: '課程', route: '/courses', icon: null, sortOrder: 1, isActive: false },
  ];

  beforeEach(async () => {
    service = jasmine.createSpyObj<MenuItemService>('MenuItemService', ['getAll', 'delete']);
    service.getAll.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [MenuItemList],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: MenuItemService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuItemList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads every item, including inactive ones, on init', () => {
    expect(service.getAll).toHaveBeenCalledTimes(1);
    expect(component.items().length).toBe(2);
  });

  it('shows the parent label for a child and a dash for a top-level group', () => {
    expect(component.parentLabel(rows[0])).toContain('頂層群組');
    expect(component.parentLabel(rows[1])).toBe('課程管理 Course');
  });

  it('greys out inactive rows', () => {
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows[0].classList).not.toContain('inactive');
    expect(bodyRows[1].classList).toContain('inactive');
  });

  it('deletes after confirmation and reloads the list', () => {
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((opts) => opts.accept?.());

    component.confirmDelete(rows[1]);

    expect(service.delete).toHaveBeenCalledWith(2);
    expect(service.getAll).toHaveBeenCalledTimes(2);
  });

  it('keeps the list when delete is refused with 409', () => {
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((opts) => opts.accept?.());
    service.delete.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { message: '仍有子項目' } })));

    component.confirmDelete(rows[0]);

    expect(service.getAll).toHaveBeenCalledTimes(1);
  });
});
