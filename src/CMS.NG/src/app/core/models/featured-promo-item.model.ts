/** Response model (GET / POST /query). ScheduleOn is 'yyyy-MM-dd'. */
export interface FeaturedPromoItem {
  pkid: number;
  scheduleOn: string;
  trainingCenterPkid: number;
  trainingCenterName: string;
  slot: number;
  promotionPkid: number;
  promoCode: string;
  topic: string;
  description: string;
}

/** Write DTO (POST / PUT). pkid is IDENTITY: ignored on create, required on update. */
export interface FeaturedPromoItemRequest {
  pkid: number;
  scheduleOn: string;
  trainingCenterPkid: number;
  slot: number;
  promotionPkid: number;
  topic: string;
  description: string;
}

/** Search DTO (POST /query). weekOf: any date in the wanted Monday–Sunday week. */
export interface FeaturedPromoItemQuery {
  trainingCenterPkid?: number | null;
  weekOf?: string | null;
}

/** Result of a PromoCode lookup (Promotion2). */
export interface PromotionLookup {
  pkid: number;
  promoCode: string;
  topic: string;
}

/** Slim lookup for the TrainingCenter tabs and dropdown. */
export interface TrainingCenterLookup {
  pkid: number;
  name: string;
}
