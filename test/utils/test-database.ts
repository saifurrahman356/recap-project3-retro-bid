import { TypeOrmModule } from '@nestjs/typeorm';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';

export function createTestDatabaseModule() {
  return TypeOrmModule.forRoot({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    dropSchema: true,
    autoLoadEntities: true,
    synchronize: true,
  });
}

export async function clearDatabase(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  const tables = dataSource.entityMetadatas.map(
    (entity) => `"${entity.tableName}"`,
  );
  await dataSource.query(`TRUNCATE ${tables.join(', ')} CASCADE`);
}
