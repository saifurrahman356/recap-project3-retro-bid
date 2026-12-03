import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { UsersService } from './users/users.service.js';

const [username, role] = process.argv.slice(2);
if (!username || (role !== 'member' && role !== 'moderator')) {
  console.error('Usage: node dist/set-role.js <username> <member|moderator>');
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
await app.get(UsersService).setRole(username, role);
await app.close();
console.log(`${username} is now ${role}`);
