import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { RowAuditItem } from '../../core/models/row-audit.model';
import { RowAuditService } from '../../core/services/row-audit.service';
import { RowAuditBadge } from './row-audit-badge';

describe('RowAuditBadge', () => {
  const trail: RowAuditItem[] = [
    { dateTime: '2026-06-04T14:30:00', userName: 'alice', actionType: 'Update', actionDesc: 'Title, ListPrice' },
    { dateTime: '2026-06-01T09:00:00', userName: 'bob', actionType: 'Insert', actionDesc: 'Kubernetes 實戰' },
  ];

  let service: jasmine.SpyObj<RowAuditService>;

  function create(pkid: number | null, rows: RowAuditItem[]): ComponentFixture<RowAuditBadge> {
    service = jasmine.createSpyObj<RowAuditService>('RowAuditService', ['history']);
    service.history.and.returnValue(of(rows));
    TestBed.configureTestingModule({
      imports: [RowAuditBadge],
      providers: [provideNoopAnimations(), { provide: RowAuditService, useValue: service }],
    });
    const fixture = TestBed.createComponent(RowAuditBadge);
    fixture.componentRef.setInput('tableName', 'Course');
    fixture.componentRef.setInput('pkid', pkid);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the latest change inline without clicking', () => {
    const fixture = create(7, trail);

    expect(service.history).toHaveBeenCalledWith('Course', 7);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Update by alice');
    expect(text).toContain('異動紀錄 History');
  });

  it('shows a neutral "no history" state when the record has no audit rows', () => {
    const fixture = create(7, []);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('no history');
    expect(text).not.toContain('Update by');
  });

  it('does not request history for an unsaved record', () => {
    const fixture = create(null, trail);

    expect(service.history).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain('no history');
  });

  it('opens a dialog listing the full trail, newest first', () => {
    const fixture = create(7, trail);
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('p-button button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const rows = Array.from(el.querySelectorAll('p-table tbody tr')).map((tr) => tr.textContent ?? '');
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('alice');
    expect(rows[0]).toContain('Title, ListPrice');
    expect(rows[1]).toContain('bob');
    expect(rows[1]).toContain('Kubernetes 實戰');
  });

  it('shows the friendly empty message in the dialog when there is no history', () => {
    const fixture = create(7, []);
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('p-button button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(el.textContent ?? '').toContain('no history yet');
  });
});
