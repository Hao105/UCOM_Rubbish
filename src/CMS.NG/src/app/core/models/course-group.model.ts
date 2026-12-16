/** Response model (GET). */
export interface CourseGroup {
  pkid: number;
  description: string;
}

/** Write DTO (POST / PUT). pkid is ignored on create. */
export interface CourseGroupRequest {
  pkid: number;
  description: string;
}

/** Search DTO (POST /query). */
export interface CourseGroupQuery {
  keyword?: string | null;
}
