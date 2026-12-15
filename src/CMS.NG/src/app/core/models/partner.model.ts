/** Response model (GET). */
export interface Partner {
  pkid: number;
  name: string;
  appKey: string;
  nameOnPartnerMenu: string;
  nameOnCourseDetailPage: string;
  displayOrder: number;
  imageFilename: string | null;
}

/** Write DTO (POST / PUT). pkid is IDENTITY: ignored on create, required on update. */
export interface PartnerRequest {
  pkid: number;
  name: string;
  appKey: string;
  nameOnPartnerMenu: string;
  nameOnCourseDetailPage: string;
  displayOrder: number;
  imageFilename: string | null;
}

/** Search DTO (POST /query). */
export interface PartnerQuery {
  keyword?: string | null;
}

/** Slim lookup for FK dropdowns. */
export interface PartnerLookup {
  pkid: number;
  name: string;
}
