/** GET response: the menu leaves one role may see. */
export interface MenuAuthorization {
  roleId: string;
  menuItemIds: number[];
}

/** PUT body: the complete new set of leaves for the role. */
export interface MenuAuthorizationRequest {
  menuItemIds: number[];
}
