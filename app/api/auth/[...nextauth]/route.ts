import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

import { verifyUserSession } from "@/lib/auth/session-recovery";
import { loadUserInfo } from "@/lib/auth/user-info";
import { getGoogleCredentials, refreshGoogleAccessToken } from "@/lib/auth/token-refresh";

import { apiEndpoints } from "@/lib/config/api-endpoints";
import { getApiBaseUrl } from "@/lib/config/app-env";

const handler = NextAuth({
  providers: [
    Google({
      ...getGoogleCredentials(),
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  jwt: {
    maxAge: 30 * 24 * 60 * 60,
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email || !account?.access_token) {
        return false;
      }

      try {
        const response = await fetch(
          `${getApiBaseUrl()}${apiEndpoints.userAdd}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${account.access_token}`,
            },
            body: JSON.stringify({
              name: user.name,
              email: user.email,
              image: user.image ?? "",
            }),
          },
        );

        if (!response.ok) {
          console.warn("User registration rejected during sign-in", response.status);
          return false;
        }
        const result = await response.json();
        return result?.msg === "OK" && result?.data === true;
      } catch (error) {
        console.error("Failed to add user on sign-in:", error);
        return false;
      }
    },

    async jwt({ token, account, user, trigger, session }) {
      if (account && user) {
        const accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + 3600 * 1000;

        return verifyUserSession({
          ...token,
          accessToken: account.access_token ?? "",
          refreshToken: account.refresh_token ?? "",
          accessTokenExpires,
          error: undefined,
          refreshRetryAt: undefined,
          userInfo: undefined,
          userInfoCheckedAt: undefined,
          userInfoRetryAt: undefined,
          nickname: null,
        }, loadUserInfo, refreshGoogleAccessToken);
      }

      if (trigger === "update" && session?.rejectAccessToken && session.rejectAccessToken === token.accessToken) {
        return { ...token, accessToken: "", accessTokenExpires: 0, error: "ReauthenticationRequired" };
      }
      if (token.error === "ReauthenticationRequired" || token.error === "UserNotRegistered") return token;
      if (trigger === "update" && session?.refreshAccessToken === true &&
          (!session.failedAccessToken || session.failedAccessToken === token.accessToken) &&
          (!token.refreshRetryAt || Date.now() >= token.refreshRetryAt)) {
        return verifyUserSession(await refreshGoogleAccessToken(token), accessToken => loadUserInfo(accessToken, true), refreshGoogleAccessToken, Date.now(), true);
      }

      // Profile updates are reloaded from the backend, not trusted from the client.
      if (
        token.error !== "AccessTokenRefreshUnavailable" &&
        token.accessTokenExpires &&
        Date.now() + 60_000 < token.accessTokenExpires
      ) {
        const force = Boolean(token.userInfo && !token.userInfo.user_id) ||
          (trigger === "update" && Boolean(session && (session.userInfo || session.refreshUserInfo === true)));
        return verifyUserSession(token, (accessToken) => loadUserInfo(accessToken, force), refreshGoogleAccessToken, Date.now(), false, force);
      }

      if (token.refreshRetryAt && Date.now() < token.refreshRetryAt) return token;
      return verifyUserSession(await refreshGoogleAccessToken(token), loadUserInfo, refreshGoogleAccessToken, Date.now(), true);
    },

    async session({ token, session }) {
      const nextSession = session;
      const usable = token.error !== "ReauthenticationRequired" && token.error !== "UserNotRegistered" &&
        Boolean(token.accessToken && token.accessTokenExpires && token.accessTokenExpires > Date.now());
      const accessToken = usable ? token.accessToken ?? "" : "";

      nextSession.accessToken = accessToken;
      nextSession.accessTokenExpires = token.accessTokenExpires;
      nextSession.error = token.error;
      nextSession.userInfo = token.userInfo ? {
        ...token.userInfo,
        user_blocks: token.userInfo.user_blocks?.map((block) => ({
          blocked_id: block.blocked_id ?? null,
          blocker_id: block.blocker_id ?? null,
          reason: block.reason,
          create_time: block.create_time,
        })),
      } : null;

      return nextSession;
    },
  },
});

export { handler as GET, handler as POST };
