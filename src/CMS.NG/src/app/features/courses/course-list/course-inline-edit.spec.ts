import { Course } from '../../../core/models/course.model';
import {
  applyInlinePatch, isEditableField, normalizeInlineValue, toCourseRequest, validateInlineValue,
} from './course-inline-edit';

const row: Course = {
  pkid: 1, title: 'Azure 入門', officialTitle: null, courseId: 'AZ-900', prodCourseId: 'AZ900', friendlyUrl: 'azure',
  displayOrder: 10, partnerPkid: 1, partnerName: 'Microsoft', courseGroupPkid: 1, courseGroupDescription: '雲端',
  publishStatusPkid: 1, publishStatusDescription: 'Published', scheduleOn: '2026-01-01', scheduleOff: '2026-12-31',
  hour: 8, listPrice: 1000, learningCredit: 2, material: null, objective: null, target: null, prerequisites: null,
  outline: null, towardCertOrExam: null, note: null, otherInfo: null, canRepeat: true, jobCategoryPkids: [1, 2],
};

describe('course inline edit helpers', () => {
  it('pkid, 原廠 and 課程群組 are not editable', () => {
    expect(isEditableField('pkid')).toBeFalse();
    expect(isEditableField('partnerName')).toBeFalse();
    expect(isEditableField('courseGroupDescription')).toBeFalse();
    expect(isEditableField('title')).toBeTrue();
  });

  it('rejects an empty or too-long title', () => {
    expect(validateInlineValue('title', '   ', row)).toContain('必填');
    expect(validateInlineValue('title', 'x'.repeat(201), row)).toContain('最多 200 字');
    expect(validateInlineValue('title', 'OK', row)).toBeNull();
  });

  it('requires non-negative numbers for 定價 and 點數 and non-negative integers for 時數', () => {
    expect(validateInlineValue('listPrice', -1, row)).not.toBeNull();
    expect(validateInlineValue('listPrice', null, row)).not.toBeNull();
    expect(validateInlineValue('learningCredit', -0.5, row)).not.toBeNull();
    expect(validateInlineValue('hour', 2.5, row)).not.toBeNull();
    expect(validateInlineValue('hour', 0, row)).toBeNull();
  });

  it('rejects an invalid date and a 上架日期 after 下架日期', () => {
    expect(validateInlineValue('scheduleOn', null, row)).not.toBeNull();
    expect(validateInlineValue('scheduleOn', new Date(2027, 0, 1), row)).toContain('不可晚於');
    expect(validateInlineValue('scheduleOn', new Date(2026, 5, 1), row)).toBeNull();
    expect(validateInlineValue('scheduleOff', new Date(2025, 11, 31), row)).toContain('不可早於');
  });

  it('normalizes dates to ISO and text to trimmed strings', () => {
    expect(normalizeInlineValue('scheduleOn', new Date(2026, 2, 5))).toBe('2026-03-05');
    expect(normalizeInlineValue('title', '  Docker  ')).toBe('Docker');
  });

  it('builds a full PUT body that keeps the job categories', () => {
    const req = toCourseRequest(row, 'title', 'New');
    expect(req.title).toBe('New');
    expect(req.jobCategoryPkids).toEqual([1, 2]);
    expect(req.partnerPkid).toBe(1);
  });

  it('updates the status label when the publish status changes', () => {
    const patched = applyInlinePatch(row, 'publishStatusPkid', 2, [{ pkid: 2, label: 'Draft' }]);
    expect(patched.publishStatusPkid).toBe(2);
    expect(patched.publishStatusDescription).toBe('Draft');
  });
});
