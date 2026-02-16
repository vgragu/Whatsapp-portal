import {
  Controller,
  Post,
  Body,
  BadRequestException,
  UnauthorizedException,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { PortalAuthGuard } from './portal-auth.guard';

@Controller('auth') // 🔥 FIXED PATH
export class AuthController {
  constructor(private readonly authService: AuthService) { }
  @Post('login')
  async login(@Body() body: { email: string; password: string }) {
    const { email, password } = body;
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }
    const isEmailExist = await this.authService.isEmailExists(email);
    if (!isEmailExist) {
      throw new UnauthorizedException({
        message: 'Invalid email',
        field: 'email',
      });
    }
    const user = await this.authService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException({
        message: 'Invalid password',
        field: 'password',
      });
    }
    return this.authService.login(user);
  }

  // ✅ FIXED
  // @UseGuards(PortalAuthGuard)

  @Get('me')
  async me(@Req() req) {
    if (process.env.NODE_ENV == 'local') {
      const email = 'vinay.jaiswal@nibavlifts.com';
      const userFromDb = await this.authService.getUserByEmail(email);

      if (userFromDb && userFromDb.email && userFromDb.company && userFromDb.company.length > 0 && userFromDb.country) {
        this.authService.syncSalesforceData(userFromDb).catch((err) => {
          console.error('Failed to sync Salesforce data on local me endpoint', err);
        });
      }

      const user = {
        id: '695cdfe3bc0b40b1ee797ab0',
        email: email,
        name: 'Vinay',
        role: 'ADMIN',
        authType: 'jwt',
        tenantIds: ['6971c8ff311fd8d68025c63f', '6971c91a636b7cc57a0b382a'],
      };
      return user;
    } else {
      const token = req.cookies?._NL_ID_Token;
      const authType = req.cookies?._NL_AUTH_TYPE;
      if (!token || !authType) {
        throw new UnauthorizedException('Missing auth cookies');
      }
      const user = await this.authService.validateUserFromCookies(
        token,
        authType,
      );
      return { user };
    }
  }
  @Post('check-email')
  async checkEmail(@Body() body: { email: string }) {
    if (!body.email) {
      throw new BadRequestException('Email is required');
    }
    return this.authService.checkEmail(body.email);
  }
  @Post('forgot-password')
  async forgotPassword(@Body() body: { email: string; newPassword: string }) {
    if (!body.email || !body.newPassword) {
      throw new BadRequestException('Email and new password are required');
    }
    return this.authService.forgotPasswordWithoutToken(
      body.email,
      body.newPassword,
    );
  }
}
