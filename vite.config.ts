import { defineConfig } from 'vite';

const base = process.env.VITE_BASE || '/';

// HMR disabled: code updates won't auto-reload the page mid-game.
// Instead the game polls /version.json and shows an in-game "please refresh" banner.
export default defineConfig({
  base,
  plugins: [
    {
      name: 'rewrite-public-base',
      transform(code, id) {
        if (base === '/') return;
        const cleanId = id.split('?')[0];
        if (!cleanId.endsWith('.ts') && !cleanId.endsWith('.css') && !cleanId.endsWith('.html')) return;
        if (!code.includes('/art/') && !code.includes('/version.json')) return;
        return code
          .replaceAll("'/art/", `'${base}art/`)
          .replaceAll('"/art/', `"${base}art/`)
          .replaceAll('`/art/', `\`${base}art/`)
          .replaceAll("'/version.json", `'${base}version.json`)
          .replaceAll('"/version.json', `"${base}version.json`)
          .replaceAll('`/version.json', `\`${base}version.json`);
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    hmr: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
