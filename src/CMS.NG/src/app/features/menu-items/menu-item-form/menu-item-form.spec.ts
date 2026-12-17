import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { MenuItemForm } from './menu-item-form';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { MenuItem } from '../../../core/models/menu-item.model';
import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';

describe('MenuItemForm', () => {
  let fixture: ComponentFixture<MenuItemForm>;
  let component: MenuItemForm;
  let service: jasmine.SpyObj<MenuItemService>;
  let router: Router;

  const rows: MenuItem[] = [
    { pkid: 1, parentId: null, labelEn: 'Course', labelZh: '課程管理', route: null, icon: null, sortOrder: 20, isActive: true },
    { pkid: 2, parentId: 1, labelEn: 'Courses', labelZh: '課程', route: '/courses', icon: null, sortOrder: 1, isActive: true },
    { pkid: 3, parentId: null, labelEn: 'Home', labelZh: '首頁', route: null, icon: null, sortOrder: 30, isActive: true },
  ];

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [MenuItemForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideRowAuditStub(),
        MessageService,
        { provide: MenuItemService, useValue: service },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MenuItemForm);
    if (id !== undefined) fixture.componentRef.setInput('id', id);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<MenuItemService>('MenuItemService', ['getAll', 'get', 'create', 'update']);
    service.getAll.and.returnValue(of(rows));
    service.get.and.returnValue(of(rows[1]));
    service.create.and.returnValue(of({ pkid: 9 }));
    service.update.and.returnValue(of(void 0));
  });

  it('offers only top-level groups as parents', async () => {
    await create();
    const values = component.groupOptions().map((o) => o.value);
    expect(values).toEqual([1, 3]);
  });

  it('creates a top-level group with a null route and parentId', async () => {
    await create();
    component.form.patchValue({ labelEn: 'Reports', labelZh: '報表', sortOrder: 40 });

    component.save();

    const sent = service.create.calls.mostRecent().args[0];
    expect(sent.parentId).toBeNull();
    expect(sent.route).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/menu-items']);
  });

  it('sends the route for a child item and trims labels', async () => {
    await create();
    component.form.patchValue({ parentId: 1, labelEn: '  Courses  ', labelZh: '課程', route: '/courses', sortOrder: 1 });

    component.save();

    const sent = service.create.calls.mostRecent().args[0];
    expect(sent.labelEn).toBe('Courses');
    expect(sent.route).toBe('/courses');
  });

  it('drops a route typed under a top-level group', async () => {
    await create();
    component.form.patchValue({ parentId: null, labelEn: 'Group', labelZh: '群組', route: '/stray', sortOrder: 1 });

    component.save();

    expect(service.create.calls.mostRecent().args[0].route).toBeNull();
  });

  it('disables the route until a parent group is chosen', async () => {
    await create();
    const route = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#route')!;
    expect(route.disabled).toBeTrue();

    component.form.controls.parentId.setValue(1);

    expect(route.disabled).toBeFalse();
  });

  it('saves as a group after an invalid route was typed and the parent cleared', async () => {
    await create();
    component.form.patchValue({ parentId: 1, labelEn: 'Reports', labelZh: '報表', route: 'no-slash', sortOrder: 1 });

    component.form.controls.parentId.setValue(null);
    expect(component.form.controls.route.value).toBe('');
    component.save();

    expect(service.create).toHaveBeenCalledTimes(1);
    expect(service.create.calls.mostRecent().args[0].route).toBeNull();
  });

  it('loading a leaf leaves its route editable', async () => {
    await create('2');
    expect(component.form.controls.route.enabled).toBeTrue();
    expect(component.form.controls.route.value).toBe('/courses');
  });

  it('does not save when the route is not absolute', async () => {
    await create();
    component.form.patchValue({ parentId: 1, labelEn: 'X', labelZh: 'X', route: 'courses', sortOrder: 1 });

    component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.form.controls.route.invalid).toBeTrue();
  });

  it('loads the record and updates it when editing', async () => {
    await create('2');
    expect(service.get).toHaveBeenCalledWith(2);
    expect(component.form.controls.labelEn.value).toBe('Courses');

    component.save();

    expect(service.update).toHaveBeenCalled();
    expect(service.update.calls.mostRecent().args[0].pkid).toBe(2);
  });
});
