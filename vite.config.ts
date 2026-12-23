import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  worker: { format: 'es' },
  optimizeDeps: { include: ['@wllama/wllama','quickjs-emscripten-core','@jitl/quickjs-singlefile-browser-release-sync'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/phaser/')) return 'phaser'
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.includes('/node_modules/@dimforge/')) return 'rapier'
        }
      }
    }
  },
  server: { host: '127.0.0.1' },
})
