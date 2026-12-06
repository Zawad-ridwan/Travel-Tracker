import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Settings for tests only. The real database is replaced by an in-memory one (src/test/setup.ts)
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/replaced-in-setup',
      JWT_ACCESS_SECRET: 'test-only-secret-that-is-long-enough-1234567890',
      APP_URL: 'http://localhost:5173',
      // Outside services stay off in tests, even if server/.env has keys for them
      BREVO_API_KEY: '',
      EMAIL_FROM_ADDRESS: '',
      CLOUDINARY_CLOUD_NAME: '',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
      ORS_API_KEY: '',
      OVERPASS_URLS: '',
      // Google sign-in is tested against a fake Google (stubFetch), never the real one
      GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-google-secret',
    },
    setupFiles: ['./src/test/setup.ts'],
    // The first run downloads a MongoDB binary (~100 MB), which can take a while
    hookTimeout: 180_000,
    testTimeout: 20_000,
    fileParallelism: false,
  },
});
