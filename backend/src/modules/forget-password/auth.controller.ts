import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from '../../modules/forget-password/auth.service';
import { ForgotPasswordDto } from '../../modules/forget-password/dto/forgot-password.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }
}
