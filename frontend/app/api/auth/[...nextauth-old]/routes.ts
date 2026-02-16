// app/api/auth/[...nextauth]/route.ts
import NextAuth, { AuthOptions, Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import axios from "axios";

// --- Types ---
interface UserWithTokens {
  id: string;
  email: string;
  name?: string;
  role?: "ADMIN" | "MANAGER" | "AGENT";
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
}

interface MyToken extends Record<string, any> {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
  id?: string;
  role?: "ADMIN" | "MANAGER" | "AGENT";
  error?: string;
}

// --- Refresh token logic ---
async function refreshAccessToken(token: MyToken): Promise<MyToken> {
  try {
    const response = await axios.post(
      `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
      {
        refreshToken: token.refreshToken,
      }
    );

    return {
      ...token,
      accessToken: response.data.accessToken,
      refreshToken: response.data.refreshToken ?? token.refreshToken,
      accessTokenExpires: Date.now() + (response.data.expiresIn ?? 3600) * 1000,
    };
  } catch (err) {
    console.error("Error refreshing access token", err);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

// --- NextAuth options ---
export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials): Promise<UserWithTokens | null> {
        if (!credentials?.email || !credentials?.password) return null;

        try {
          const res = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/auth/login`,
            {
              email: credentials.email,
              password: credentials.password,
            }
          );

          const data = res.data;

          if (!data?.accessToken || !data?.refreshToken || !data.user)
            return null;

          return {
            id: data.user.id,
            email: data.user.email,
            name: data.user.name,
            role: data.user.role,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            accessTokenExpires: Date.now() + 60 * 60 * 1000, // 1 hour
          };
        } catch (err) {
          console.error("Authorize error:", err);
          return null;
        }
      },
    }),
  ],

  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: { strategy: "jwt" },
  debug: process.env.NODE_ENV !== "production",

  callbacks: {
    async jwt({ token, user }): Promise<MyToken> {
      // Initial login
      if (user) {
        return {
          ...token,
          ...user,
        } as MyToken;
      }

      const myToken = token as MyToken;

      // If token not expired, return it
      if (
        myToken.accessTokenExpires &&
        Date.now() < myToken.accessTokenExpires
      ) {
        return myToken;
      }

      // Token expired, refresh it
      return await refreshAccessToken(myToken);
    },

    async session({ session, token }): Promise<Session> {
      const myToken = token as MyToken;
      session.user = {
        ...session.user,
        id: myToken.id,
        role: myToken.role,
        accessToken: myToken.accessToken,
      };
      return session;
    },
  },
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
