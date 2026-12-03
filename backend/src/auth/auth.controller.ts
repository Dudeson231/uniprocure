//import { Controller } from '@nestjs/common';

//@Controller('auth')
//export class AuthController {}

import { Controller, Post, Body, Get, UseGuards, Request, Patch } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthGuard } from './guards/auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // This route is completely locked down by the AuthGuard
  @Get('me')
  @UseGuards(AuthGuard)
  getProfile(@Request() req: any) {
    return {
      message: 'Access granted to secure route!',
      user: req.user,
    };
  }

  @UseGuards(JwtAuthGuard) // Ensure they must be logged in
  @Patch('change-password')
  updatePassword(@Request() req: any, @Body() body: { newPassword: string }) {
    // Extract userId securely from the JWT payload (sub)
    const userId = req.user.userId || req.user.sub;
    return this.authService.updatePassword(userId, body.newPassword);
  }

  @UseGuards(AuthGuard)
  @Patch('profile')
  updateProfile(
    @Request() req: any,
    @Body() body: { name?: string; eSignature?: string | null },
  ) {
    const userId = req.user.userId || req.user.sub;
    return this.authService.updateProfile(userId, body);
  }
}