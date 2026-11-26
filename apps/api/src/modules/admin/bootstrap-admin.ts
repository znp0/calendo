import 'reflect-metadata';

import { argv, stdin, stdout } from 'node:process';

import input from '@inquirer/input';
import passwordPrompt from '@inquirer/password';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { isEmail, maxLength, minLength } from 'class-validator';

import { environmentConfig } from '@/config/environment';
import { AdminBootstrapService } from '@/modules/admin/admin-bootstrap.service';
import type { AdminCredentials } from '@/modules/admin/admin-bootstrap.service';
import { passwordLength } from '@/modules/auth/password-policy';
import { PrismaModule } from '@/modules/prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [environmentConfig] }),
    PrismaModule,
  ],
  providers: [AdminBootstrapService],
})
class BootstrapAdminModule {}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function promptForCredentials(): Promise<AdminCredentials> {
  const name = await input({
    message: 'Name',
    validate: (value) =>
      (value.trim().length > 0 && !value.includes('\0')) || 'Enter a name.',
  });
  const email = await input({
    message: 'Email',
    validate: (value) => {
      const normalized = normalizeEmail(value);
      return (
        (isEmail(normalized) && maxLength(normalized, 254)) ||
        'Enter a valid email address.'
      );
    },
  });
  const password = await passwordPrompt({
    message: 'Password',
    toggleMask: false,
    validate: (value) =>
      (minLength(value, passwordLength.min) &&
        maxLength(value, passwordLength.max)) ||
      `Choose a password of ${passwordLength.min} to ${passwordLength.max} characters.`,
  });
  await passwordPrompt({
    message: 'Confirm password',
    toggleMask: false,
    validate: (value) => value === password || 'Passwords do not match.',
  });

  return { name: name.trim(), email: normalizeEmail(email), password };
}

async function bootstrapAdmin(): Promise<void> {
  if (argv.length !== 2 || !stdin.isTTY || !stdout.isTTY) {
    console.error(
      'Run bootstrap:admin in an interactive terminal without arguments.',
    );
    process.exitCode = 1;
    return;
  }

  const credentials = await promptForCredentials();
  const app = await NestFactory.createApplicationContext(BootstrapAdminModule, {
    abortOnError: false,
    logger: false,
  });

  let result;
  try {
    result = await app.get(AdminBootstrapService).createFirstAdmin(credentials);
  } finally {
    await app.close();
  }

  switch (result) {
    case 'created':
      console.log('First administrator created.');
      break;
    case 'admin-exists':
      console.log('An administrator account already exists.');
      break;
    case 'email-in-use':
      console.error('The email already belongs to an existing account.');
      process.exitCode = 1;
      break;
  }
}

bootstrapAdmin().catch((error: unknown) => {
  if (error instanceof Error && error.name === 'ExitPromptError') {
    console.error('Administrator bootstrap cancelled.');
    process.exitCode = 130;
    return;
  }

  console.error(
    'Administrator bootstrap failed. Check the API environment and database migrations.',
  );
  process.exitCode = 1;
});
