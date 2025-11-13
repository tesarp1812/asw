import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';
import { Role } from '../common/constants/role.enum';

async function bootstrap() {
  const appContext = await NestFactory.createApplicationContext(AppModule);
  const usersService = appContext.get(UsersService);

  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';
  const authorPassword = process.env.SEED_AUTHOR_PASSWORD ?? 'Author123!';

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const authorHash = await bcrypt.hash(authorPassword, 12);

  await usersService.ensureAdminSeed({
    name: 'Admin User',
    email: 'admin@example.com',
    passwordHash: adminHash,
  });

  const authorExisting = await usersService.findByEmail('author@example.com');
  if (!authorExisting) {
    await usersService.createUser({
      name: 'Author User',
      email: 'author@example.com',
      passwordHash: authorHash,
      role: Role.Author,
    });
  }

  console.log(
    'Seed completed. Admin credentials: admin@example.com /',
    adminPassword,
  );

  console.log('Author credentials: author@example.com /', authorPassword);

  await appContext.close();
}

bootstrap().catch((error) => {
  console.error('Seed failed', error);
  process.exit(1);
});
