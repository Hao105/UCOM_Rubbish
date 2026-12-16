/**
 * AppUser (使用者). The password is NEVER part of these models: the server stores SHA256(defaultPassword)
 * on create, and resets are done by POST api/Auth/reset-password. Dates are ISO strings.
 */
export interface AppUser {
  pkid: number;
  userId: string;
  userName: string;
  isActive: boolean;
  passwordUpdatedTime: string | null;
}

/** Write DTO. On update userId identifies the row and is not changed. */
export interface AppUserRequest {
  userId: string;
  userName: string;
  isActive: boolean;
}

/** Search DTO. Null = no filter. Unchecked checkbox is sent as null, never false. */
export interface AppUserQuery {
  keyword?: string | null;
  isActive?: boolean | null;
}
