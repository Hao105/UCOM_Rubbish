import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PublishStatusDetail } from './publish-status-detail';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { PublishStatus } from '../../../core/models/publish-status.model';

describe('PublishStatusDetail', () => {
  let fixture: ComponentFixture<PublishStatusDetail>;
  let service: jasmine.SpyObj<PublishStatusService>;

  const item: PublishStatus = {
    pkid: 2,
    description: '已發布',
    isDraft: false,
    isPublished: true,
    isDiscontinued: false,
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [PublishStatusDetail],
      providers: [provideRouter([]), { provide: PublishStatusService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PublishStatusDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['get']);
  });

  it('loads the status by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(item));
    const el = await create('2');

    expect(service.get).toHaveBeenCalledWith(2);
    expect(el.querySelector('[data-field="description"]')?.textContent).toContain('已發布');
    expect(el.querySelector('[data-field="isPublished"]')?.textContent).toContain('是');
    expect(el.querySelector('[data-field="isDraft"]')?.textContent).toContain('否');
  });

  it('shows a not-found message when the API returns an error', async () => {
    service.get.and.returnValue(throwError(() => new Error('404')));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99');
  });
});
