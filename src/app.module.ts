import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { AuctionsModule } from './auctions/auctions.module.js';
import { BidsModule } from './bids/bids.module.js';
import { WatchlistModule } from './watchlist/watchlist.module.js';

@Module({
  imports: [
    ConfigModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const production = configService.get('NODE_ENV') === 'production';
        return {
          type: 'postgres',
          url: configService.getOrThrow<string>('DATABASE_URL'),
          autoLoadEntities: true,
          synchronize: !production,
          migrations: ['dist/migrations/*.js'],
          logging: false,
          migrationsRun: production,
        };
      },
    }),
    AuthModule,
    UsersModule,
    AuctionsModule,
    BidsModule,
    WatchlistModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: 'APP_PIPE',
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
