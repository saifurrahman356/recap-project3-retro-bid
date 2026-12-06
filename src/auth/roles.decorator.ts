import { Reflector } from '@nestjs/core';
import type { Role } from '../users/entities/user.entity.js';

export const Roles = Reflector.createDecorator<Role[]>();
