/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/.test-dist'],
  testMatch: ['**/*.spec.js'],
  testPathIgnorePatterns: ['/node_modules/', '\\.integration\\.spec\\.js$'],
  transform: {},
  clearMocks: true,
  maxWorkers: 2,
};
