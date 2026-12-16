import { Course, CourseRequest } from '../../../core/models/course.model';
import { LookupItem } from '../../../core/models/lookup.model';
import { toIso } from '../../../core/utils/date-only';

/** Columns that can be edited in place on the list. pkid, 原廠 and 課程群組 are read-only. */
export const EDITABLE_FIELDS = [
  'displayOrder', 'courseId', 'prodCourseId', 'title', 'publishStatusPkid',
  'scheduleOn', 'scheduleOff', 'hour', 'listPrice', 'learningCredit', 'canRepeat',
] as const;

export type EditableField = (typeof EDITABLE_FIELDS)[number];

export function isEditableField(field: string): field is EditableField {
  return (EDITABLE_FIELDS as readonly string[]).includes(field);
}

/** Returns an error message, or null when the draft may be saved. */
export function validateInlineValue(field: EditableField, draft: unknown, row: Course): string | null {
  switch (field) {
    case 'title':
      return requiredText(draft, 200, '課程名稱');
    case 'courseId':
      return requiredText(draft, 50, '簡介代碼');
    case 'prodCourseId':
      return requiredText(draft, 50, '科目代碼');
    case 'displayOrder':
      return isInteger(draft) ? null : '顯示順序必須為整數';
    case 'hour':
      return isInteger(draft) && Number(draft) >= 0 ? null : '時數必須為非負整數';
    case 'listPrice':
      return isNonNegative(draft) ? null : '定價必須為非負數';
    case 'learningCredit':
      return isNonNegative(draft) ? null : '點數必須為非負數';
    case 'publishStatusPkid':
      return draft === null || draft === undefined ? '請選擇上架狀態' : null;
    case 'canRepeat':
      return null;
    case 'scheduleOn': {
      if (!isValidDate(draft)) return '上架日期無效';
      return toIso(draft)! > row.scheduleOff ? '上架日期不可晚於下架日期' : null;
    }
    case 'scheduleOff': {
      if (!isValidDate(draft)) return '下架日期無效';
      return toIso(draft)! < row.scheduleOn ? '下架日期不可早於上架日期' : null;
    }
  }
}

/** Converts a validated draft to the value sent to the API (dates as ISO strings, text trimmed). */
export function normalizeInlineValue(field: EditableField, draft: unknown): string | number | boolean {
  switch (field) {
    case 'scheduleOn':
    case 'scheduleOff':
      return toIso(draft as Date)!;
    case 'title':
    case 'courseId':
    case 'prodCourseId':
      return String(draft).trim();
    case 'canRepeat':
      return Boolean(draft);
    default:
      return Number(draft);
  }
}

/**
 * Builds a full PUT body from the freshly loaded course, changing one field.
 * The full record is required: PUT replaces the n-n job categories, so they must be carried over.
 */
export function toCourseRequest(course: Course, field: EditableField, value: string | number | boolean): CourseRequest {
  const request: CourseRequest = {
    pkid: course.pkid,
    title: course.title,
    officialTitle: course.officialTitle,
    courseId: course.courseId,
    prodCourseId: course.prodCourseId,
    friendlyUrl: course.friendlyUrl,
    displayOrder: course.displayOrder,
    partnerPkid: course.partnerPkid,
    courseGroupPkid: course.courseGroupPkid,
    publishStatusPkid: course.publishStatusPkid,
    scheduleOn: course.scheduleOn,
    scheduleOff: course.scheduleOff,
    hour: course.hour,
    listPrice: course.listPrice,
    learningCredit: course.learningCredit,
    material: course.material,
    objective: course.objective,
    target: course.target,
    prerequisites: course.prerequisites,
    outline: course.outline,
    towardCertOrExam: course.towardCertOrExam,
    note: course.note,
    otherInfo: course.otherInfo,
    canRepeat: course.canRepeat,
    jobCategoryPkids: course.jobCategoryPkids,
  };
  return { ...request, [field]: value } as CourseRequest;
}

/** The list row after a successful save: same row, new value (and status label when it changed). */
export function applyInlinePatch(row: Course, field: EditableField, value: string | number | boolean, publishStatuses: LookupItem[]): Course {
  const patched = { ...row, [field]: value } as Course;
  if (field === 'publishStatusPkid') {
    patched.publishStatusDescription = publishStatuses.find((s) => s.pkid === value)?.label ?? row.publishStatusDescription;
  }
  return patched;
}

/** True when the draft equals the stored value, so no save is needed. */
export function isUnchanged(field: EditableField, value: string | number | boolean, row: Course): boolean {
  return value === row[field];
}

function requiredText(v: unknown, max: number, label: string): string | null {
  if (typeof v !== 'string' || v.trim() === '') return `${label}為必填`;
  if (v.trim().length > max) return `${label}最多 ${max} 字`;
  return null;
}

function isInteger(v: unknown): boolean {
  return typeof v === 'number' && Number.isInteger(v);
}

function isNonNegative(v: unknown): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function isValidDate(v: unknown): v is Date {
  return v instanceof Date && !Number.isNaN(v.getTime());
}
