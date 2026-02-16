import NextAuth, { DefaultSession, DefaultUser } from "next-auth";
import { JWT as DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface User extends DefaultUser {
    accessToken?: string;
    role?: "ADMIN" | "MANAGER" | "AGENT";
    id?: string;
    tenantId?: string;
  }

  interface Session extends DefaultSession {
    user: {
      accessToken?: string;
      role?: "ADMIN" | "MANAGER" | "AGENT";
      id?: string;
      tenantId?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    accessToken?: string;
    role?: "ADMIN" | "MANAGER" | "AGENT";
    userId?: string;
    tenantId?: string;
  }
}
