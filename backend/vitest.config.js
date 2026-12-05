import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globalSetup: ['./tests/globalSetup.js'],
    setupFiles: ['./tests/setup.js'],
    env: { NODE_ENV: 'test', BCRYPT_ROUNDS: '4', JWT_SECRET: 'test-secret' },
    testTimeout: 20000,
    hookTimeout: 60000,
  },
});
