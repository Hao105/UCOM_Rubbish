/** One change in a record's audit history (GET /api/rowaudit). */
export interface RowAuditItem {
  dateTime: string;
  userName: string;
  actionType: 'Insert' | 'Update' | 'Delete' | string;
  actionDesc: string | null;
}
