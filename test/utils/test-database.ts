import { TypeOrmModule } from '@nestjs/typeorm';

export function createTestDatabaseModule() {
  return TypeOrmModule.forRoot({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    dropSchema: true,
    autoLoadEntities: true,
    synchronize: true,
  });
}
