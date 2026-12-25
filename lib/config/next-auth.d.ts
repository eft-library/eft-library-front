import type { DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session extends DefaultSession {
    accessToken: string;
    accessTokenExpires?: number;
    error?: "ReauthenticationRequired" | "AccessTokenRefreshUnavailable" | "UserInfoUnavailable" | "UserNotRegistered";
    userInfo: {
      email?: string;
      attendance_count?: number;
      nickname?: string;
      is_admin?: boolean;
      user_id?: string;
      last_update_nickname?: string;
      end_time?: string;
      start_time?: string;
      reason?: string;
      user_blocks?: Array<{
        reason: string;
        create_time: string;
        blocked_id: string | null;
        blocker_id: string | null;
      }>;
    } | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    accessToken?: string;
    error?: "ReauthenticationRequired" | "AccessTokenRefreshUnavailable" | "UserInfoUnavailable" | "UserNotRegistered";
    refreshRetryAt?: number;
    userInfoCheckedAt?: number;
    userInfoRetryAt?: number;
    refreshToken?: string;
    accessTokenExpires?: number;
    nickname?: string | null;
    userInfo?: {
      email?: string;
      attendance_count?: number;
      nickname?: string;
      is_admin?: boolean;
      user_id?: string;
      last_update_nickname?: string;
      end_time?: string;
      start_time?: string;
      reason?: string;
      user_blocks?: Array<{
        reason: string;
        create_time: string;
        blocked_id: string | null;
        blocker_id: string | null;
      }>;
    } | null;
  }
}
