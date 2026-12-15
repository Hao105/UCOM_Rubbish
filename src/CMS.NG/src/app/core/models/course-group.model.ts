/** Response model (GET). */
export interface CourseGroup {
  pkid: number;
  description: string;
}

/** Write DTO (POST / PUT). pkid is IDENTITY: ignored on create, required on update. */
export interface CourseGroupRequest {
  pkid: number;
  description: string;
}

/** Search DTO (POST /query). */
export interface CourseGroupQuery {
  keyword?: string | null;
}

/** Slim lookup for FK dropdowns. */
export interface CourseGroupLookup {
  pkid: number;
  description: string;
}
