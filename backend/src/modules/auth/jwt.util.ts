import * as jwt from 'jsonwebtoken';

export function verifyPortalJwtToken(token: string) {
  return jwt.verify(
    decodeURIComponent(token),
    process.env.PORTAL_JWT_SECRET!,
  ) as {
    name: string;
    email: string;
    employeeId: string;
    isAdmin: number;
    iat: number;
    exp: number;
  };
}
