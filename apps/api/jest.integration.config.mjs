import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

if (existsSync('.env')) {
  loadEnvFile('.env');
}

/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/.test-dist/test'],
  testMatch: ['**/*.integration.spec.js'],
  transform: {},
  testTimeout: 15000,
};
