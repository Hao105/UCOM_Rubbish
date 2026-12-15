/** Response model (GET). */
export interface PublishStatus {
  pkid: number;
  description: string;
  isDraft: boolean;
  isPublished: boolean;
  isDiscontinued: boolean;
}

/** Write DTO (POST / PUT). pkid is supplied by the caller on create. */
export interface PublishStatusRequest {
  pkid: number;
  description: string;
  isDraft: boolean;
  isPublished: boolean;
  isDiscontinued: boolean;
}

/** Search DTO (POST /query). Tri-state bools: null = no filter. */
export interface PublishStatusQuery {
  keyword?: string | null;
  isDraft?: boolean | null;
  isPublished?: boolean | null;
  isDiscontinued?: boolean | null;
}

/** Slim lookup for FK dropdowns. */
export interface PublishStatusLookup {
  pkid: number;
  description: string;
}
