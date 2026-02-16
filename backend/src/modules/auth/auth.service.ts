import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { verifyPortalJwtToken } from './jwt.util';
import { verifyGoogleAccessToken } from './google.util';
import { SalesforceService } from '../salesforce/salesforce.service';
import { OpportunityService } from '../opportunity/opportunity.service';
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly salesforceService: SalesforceService,
    private readonly opportunityService: OpportunityService,
  ) { }

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      throw new UnauthorizedException({
        message: 'Invalid email address',
        field: 'email',
      });
    }

    const match = await bcrypt.compare(password, user.passwordHash);

    if (!match) {
      throw new UnauthorizedException({
        message: 'Invalid password',
        field: 'password',
      });
    }

    const { passwordHash, resetToken, resetTokenExpiry, ...safeUser } = user;
    return safeUser;
  }

  async login(user: any) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantIds: user.tenantIds,
    };

    // Trigger Salesforce data fetch if user has companies and country
    if (user.email && user.company && user.company.length > 0 && user.country) {
      // Run this asynchronously to not block login
      this.syncSalesforceData(user).catch((err) => {
        console.error('Failed to sync Salesforce data on login', err);
      });
    }

    return {
      accessToken: this.jwtService.sign(payload),
      user,
    };
  }

  public async syncSalesforceData(user: any) {
    const states = user.states || [];
    const companies = user.company || [];

    const stateStr = states.join(', ');

    const opportunities = await this.salesforceService.fetchOpportunities({
      email: user.email,
      company: companies,
      country: user.country,
      state: stateStr,
      roleName: user.role,
    });

    if (opportunities && opportunities.length > 0) {
      const defaultTenantId = user.tenantIds && user.tenantIds.length > 0 ? user.tenantIds[0] : '';
      if (defaultTenantId) {
        await this.opportunityService.upsertMany(opportunities, defaultTenantId);
      }
    }
  }
  async isEmailExists(email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    return !!user;
  }

  async getUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async checkEmail(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new NotFoundException('Enter a valid email address');
    }
    return { message: 'Email found', email };
  }

  async forgotPasswordWithoutToken(email: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new NotFoundException('Invalid email');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { email },
      data: { passwordHash: hashedPassword },
    });

    return { message: 'Password updated successfully' };
  }

  async validateUserFromCookies(token: string, authType: string) {
    let userPayload;

    if (authType === 'jwt') {
      userPayload = verifyPortalJwtToken(token);
    } else if (authType === 'google') {
      userPayload = await verifyGoogleAccessToken(token);
    } else {
      throw new UnauthorizedException('Unknown auth type');
    }

    // Check user in WhatsApp DB
    const user = await this.prisma.user.findUnique({
      where: { email: userPayload.email },
    });
    if (!user) {
      throw new UnauthorizedException('User not found in WhatsApp DB');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.fullName,
      role: user.role,
      authType,
    };
  }
}
