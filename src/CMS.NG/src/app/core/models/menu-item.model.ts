/** One MenuItem row as the Menu editor sees it (active or not). */
export interface MenuItem {
  pkid: number;
  parentId: number | null;
  labelEn: string;
  labelZh: string;
  route: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
}

/** Create/update body. pkid is taken from the route on update. */
export interface MenuItemRequest {
  pkid: number;
  parentId: number | null;
  labelEn: string;
  labelZh: string;
  route: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
}
