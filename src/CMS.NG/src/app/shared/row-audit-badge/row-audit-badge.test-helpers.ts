import { Provider } from '@angular/core';
import { of } from 'rxjs';
import { RowAuditService } from '../../core/services/row-audit.service';

/** Stubs the audit-history call so page specs that render the badge need no HTTP backend. */
export function provideRowAuditStub(): Provider {
  const stub = jasmine.createSpyObj<RowAuditService>('RowAuditService', ['history']);
  stub.history.and.returnValue(of([]));
  return { provide: RowAuditService, useValue: stub };
}
