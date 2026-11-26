/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/.test-dist/src/$1.js',
    '^@test/(.*)$': '<rootDir>/.test-dist/test/$1.js',
  },
  roots: ['<rootDir>/.test-dist'],
  testMatch: ['**/*.spec.js'],
  testPathIgnorePatterns: ['/node_modules/', '\\.integration\\.spec\\.js$'],
  transform: {},
  clearMocks: true,
  maxWorkers: 2,
};
