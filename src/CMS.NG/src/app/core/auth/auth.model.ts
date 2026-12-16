/** Profile returned by POST /api/Auth/login and kept in session storage. */
export interface AuthProfile {
  userId: string;
  userName: string;
  accessToken: string;
}

/** Response of PUT /api/Auth/profile. */
export interface ProfileResponse {
  userId: string;
  userName: string;
}
