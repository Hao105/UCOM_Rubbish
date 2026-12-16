import { Provider } from '@angular/core';
import { of } from 'rxjs';
import { RowAuditService } from '../../core/services/row-audit.service';

/**
 * Stubs the audit-history call so page specs that render the badge need no HTTP backend.
 * Plain object (no jasmine global) so this file also compiles in the app build.
 */
export function provideRowAuditStub(): Provider {
  const stub: Partial<RowAuditService> = { history: () => of([]) };
  return { provide: RowAuditService, useValue: stub };
}
