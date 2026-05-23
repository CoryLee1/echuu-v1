import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// `npm run tauri dev` sets TAURI_ENV_PLATFORM. When inside Tauri we want a
// strict port and no auto-open; otherwise dev is just a normal vite app.
const isTauri = !!process.env.TAURI_ENV_PLATFORM;
const isDressingRoomOnly = process.env.ECHUU_DRESSING_ROOM_ONLY === '1';

export default defineConfig({
  plugins: [react()],
  // Electron file:// loader needs relative paths; dressing-room-only build
  // always ships as a desktop app, so use './' there.
  base: isDressingRoomOnly ? './' : '/',
  // Vite picks the next free port; tauri.conf.json points to 5174.
  // strictPort=false lets normal `npm run dev` survive when 5174 is taken,
  // but inside Tauri we lock it so the dev URL matches.
  clearScreen: false,
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: isTauri,
  },
  envPrefix: ['VITE_', 'TAURI_'],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      three: path.resolve(__dirname, './node_modules/three'),
    },
    dedupe: ['three', 'postprocessing', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'],
  },
  optimizeDeps: {
    include: ['three', 'postprocessing', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'],
  },
  build: {
    // tauri uses the matched window size, but smaller assets render faster
    target: 'esnext',
    minify: 'esbuild',
    sourcemap: false,
    rollupOptions: isDressingRoomOnly
      ? {
          input: path.resolve(__dirname, 'dressing-room.html'),
        }
      : undefined,
  },
});
