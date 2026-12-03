import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { AuthenticatedRequest, AuthUser } from '../auth/auth.types.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user;
  },
);
