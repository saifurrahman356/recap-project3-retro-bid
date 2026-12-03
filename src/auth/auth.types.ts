import type { Request } from 'express';
import { Role } from '../users/entities/user.entity.js';

export type JwtPayload = { sub: string; username: string; role: Role };

export type AuthUser = { id: string; username: string; role: Role };

export type AuthenticatedRequest = Request & { user: AuthUser };
