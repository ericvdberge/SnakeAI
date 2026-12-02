import { defineConfig } from 'vitest/config'

// The lib/ folders of both layers are framework-free TypeScript, so they are tested in plain Node.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
