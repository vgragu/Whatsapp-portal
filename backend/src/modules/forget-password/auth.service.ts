import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as nodemailer from 'nodemailer';
import { ForgotPasswordDto } from '../../modules/forget-password/dto/forgot-password.dto';
import { ResetPasswordDto } from '../../modules/forget-password/dto/update-logger.dto';

@Injectable()
export class AuthService {
  login(user: void) {
    throw new Error('Method not implemented.');
  }
  validateUser(email: string, password: string) {
    throw new Error('Method not implemented.');
  }
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  // 🔹 Forgot Password Flow
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new NotFoundException('No account found with this email.');
    }

    // Generate a JWT reset token (valid for 15 min)
    const token = this.jwtService.sign(
      { id: user.id, email: user.email },
      { secret: process.env.JWT_SECRET, expiresIn: '15m' },
    );

    // Save token and expiry in DB
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: token,
        resetTokenExpiry: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes later
      },
    });

    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    await this.sendResetEmail(user.email, resetLink);

    return { message: 'Password reset link sent successfully.' };
  }

  // 🔹 Reset Password Flow
  async resetPassword(dto: ResetPasswordDto) {
    try {
      const decoded = this.jwtService.verify(dto.token, {
        secret: process.env.JWT_SECRET,
      });

      const user = await this.prisma.user.findUnique({
        where: { id: decoded.id },
      });

      if (!user) throw new NotFoundException('User not found.');

      // Check token match and expiry
      if (
        user.resetToken !== dto.token ||
        !user.resetTokenExpiry ||
        user.resetTokenExpiry < new Date()
      ) {
        throw new BadRequestException('Invalid or expired token.');
      }

      const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: hashedPassword, // matches Prisma schema
          resetToken: null,
          resetTokenExpiry: null,
        },
      });

      return { message: 'Password has been reset successfully.' };
    } catch (err) {
      throw new BadRequestException('Invalid or expired token.');
    }
  }

  // 🔹 Send Reset Email
  private async sendResetEmail(email: string, resetLink: string) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"Support Team" <${process.env.MAIL_USER}>`,
      to: email,
      subject: 'Reset Your Password',
      html: `
        <h2>Password Reset Request</h2>
        <p>Click the link below to reset your password:</p>
        <a href="${resetLink}" target="_blank">${resetLink}</a>
        <p>This link will expire in 15 minutes.</p>
      `,
    };

    await transporter.sendMail(mailOptions);
  }
}
