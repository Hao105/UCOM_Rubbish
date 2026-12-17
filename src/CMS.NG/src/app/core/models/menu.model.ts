/** One node of the sidebar menu tree from GET /api/menu/me. Groups have children; leaves have a route. */
export interface MenuNode {
  pkid: number;
  labelEn: string;
  labelZh: string;
  route: string | null;
  icon: string | null;
  children: MenuNode[];
}
