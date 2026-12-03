import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest } from './auth.types.js';
import { ApiOperation, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { toDto } from '../common/utils/transform.util.js';
import { Public } from '../decorators/public.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { TokenResponseDto } from './dto/token-response.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  @ApiOperation({ summary: 'Registers a new user' })
  async create(@Body() registerDto: RegisterDto): Promise<UserResponseDto> {
    const user = await this.authService.register(registerDto);
    return toDto(UserResponseDto, user);
  }

  @Post('login')
  @Public()
  @ApiOperation({ summary: 'Logs in a user and returns an access token' })
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto): Promise<TokenResponseDto> {
    const accessToken = await this.authService.login(dto);
    const response = toDto(TokenResponseDto, accessToken);
    return response;
  }

  @Get('me')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiOperation({ summary: 'Returns the currently authenticated user' })
  async me(@Req() request: AuthenticatedRequest): Promise<UserResponseDto> {
    return toDto(UserResponseDto, request.user);
  }
}
