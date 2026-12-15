export interface RoleLookup {
  pkid: number;
  roleId: string;
  roleName: string;
}

/** Response model (GET). The password hash is backend-only and never part of these models. */
export interface AppUser {
  pkid: number;
  userId: string;
  userName: string;
  isActive: boolean;
  /** UTC without a timezone suffix; null while the user still has the default password. */
  passwordUpdatedTime: string | null;
  roleCount: number;
  /** Populated on GET by pkid. */
  roles: RoleLookup[];
}

/** Write DTO (POST / PUT). */
export interface AppUserRequest {
  pkid: number;
  userId: string;
  userName: string;
  isActive: boolean;
  roleIds: string[];
}

/** Search DTO (POST /query). Dates are 'yyyy-MM-dd'. */
export interface AppUserQuery {
  keyword?: string | null;
  isActive?: boolean | null;
  roleId?: string | null;
  passwordUpdatedFrom?: string | null;
  passwordUpdatedTo?: string | null;
}
