import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { IS_PUBLIC_ROUTE } from './public.decorator';

export const SESSION_COOKIE_NAME = 'aquameter_session';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_ROUTE,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const session = this.readCookie(request.headers.cookie);
    const staff = session ? await this.auth.authenticate(session) : null;
    if (!staff) throw new UnauthorizedException('Authentication required');

    request.staff = staff;
    return true;
  }

  private readCookie(header: string | undefined): string | null {
    if (!header) return null;
    const cookie = header
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
    return cookie?.slice(SESSION_COOKIE_NAME.length + 1) || null;
  }
}
