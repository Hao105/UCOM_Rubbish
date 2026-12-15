/** Response model (GET). */
export interface HotCourse {
  pkid: number;
  displayOrder: number;
  coursePkid: number;
  enable: boolean;

  /** Read-only labels from JOIN Course. */
  courseId: string;
  courseTitle: string;
}

/** Write DTO (POST / PUT). pkid is IDENTITY: ignored on create, required on update. */
export interface HotCourseRequest {
  pkid: number;
  displayOrder: number;
  coursePkid: number;
  enable: boolean;
}

/** Search DTO (POST /query). null = no filter. */
export interface HotCourseQuery {
  keyword?: string | null;
  coursePkid?: number | null;
  enable?: boolean | null;
}

/** Slim lookup for Course FK dropdowns: label = CourseId + ' ' + Title. */
export interface CourseLookup {
  pkid: number;
  label: string;
}
