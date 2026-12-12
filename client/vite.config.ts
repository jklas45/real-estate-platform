import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
    watch: {
      usePolling: true, // Guarantees file update pickup on all host OS Docker mounts
    },
    fs: {
      // Allow importing ../shared (mounted at /shared in the container)
      allow: ['..'],
    },
  },
});
