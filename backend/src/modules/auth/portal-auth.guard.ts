import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { OAuth2Client } from 'google-auth-library';
import { verifyGoogleAccessToken } from './google.util';
@Injectable()
export class PortalAuthGuard implements CanActivate {
  private googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  private isLocal = process.env.NODE_ENV === 'local';
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) { }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (process.env.NODE_ENV == 'local') {
      const user = {
        id: '695cdfe3bc0b40b1ee797ab0',
        email: 'vinay.jaiswal@nibavlifts.com',
        name: 'Vinay',
        role: 'PRESALES',
        authType: 'jwt',
        tenantIds: ['6971c8ff311fd8d68025c63f', '6971c91a636b7cc57a0b382a'],
      };
      req.user = user;
      return true;
    }


    const token = req.cookies?._NL_ID_Token;
    const authType = req.cookies?._NL_AUTH_TYPE;
    const path = req.route?.path || req.url;

    if (path === '/webhooks' || path === '/api/webhooks') {
      return true;
    }
    // LOCAL: skip JWT entirely
    if (this.isLocal) {
      req.user = {
        id: '69520e89e63e1b3f340785ad',
        email: 'local@user.com',
        role: 'ADMIN',
        authType: 'jwt',
      };
      return true;
    }
    if (!token || !authType) {
      throw new UnauthorizedException('Missing auth cookies');
    }
    let payload: any;
    // ---------------- JWT ----------------
    if (authType === 'jwt') {
      try {
        payload = this.jwtService.verify(token, {
          secret: process.env.PORTAL_JWT_SECRET,
        });
      } catch {
        throw new UnauthorizedException('Invalid JWT token');
      }
    }
    // ---------------- GOOGLE ----------------
    else if (authType === 'google') {
      payload = await verifyGoogleAccessToken(token);
    }
    // ---------------- DB CHECK ----------------
    const email = payload?.email;
    if (!email) {
      throw new UnauthorizedException('Email not found in token');
    }
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('User not found in WhatsApp DB');
    }
    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      authType,
    };
    return true;
  }
}
