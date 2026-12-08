import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { SESSION_COOKIE_NAME } from './auth.guard';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';

const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.AUTH_COOKIE_SECURE === 'true'
      || (
        process.env.AUTH_COOKIE_SECURE === undefined
        && process.env.NODE_ENV === 'production'
      ),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Staff authenticated' })
  @ApiUnauthorizedResponse({ description: 'Invalid username or password' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto.username, dto.password);
    response.cookie(SESSION_COOKIE_NAME, result.session, cookieOptions());
    return { staff: result.staff };
  }

  @Get('me')
  @ApiOkResponse({ description: 'Current authenticated staff member' })
  me(@Req() request: Request) {
    return { staff: request.staff };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) response: Response) {
    const { maxAge: _maxAge, ...options } = cookieOptions();
    response.clearCookie(SESSION_COOKIE_NAME, options);
    return { status: 'ok' };
  }
}
