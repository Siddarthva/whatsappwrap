import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import groqHandler from './api/groq.js';

function devGroqProxyPlugin() {
  return {
    name: 'whatsappwrap-dev-groq-proxy',
    configureServer(server) {
      server.middlewares.use('/api/groq', async (req, res, next) => {
        if (req.url && req.url !== '/' && !req.url.startsWith('?')) {
          return next();
        }
        const env = loadEnv('development', process.cwd(), '');
        if (env.GROQ_API_KEY) {
          process.env.GROQ_API_KEY = env.GROQ_API_KEY;
        }
        if (env.GROQ_MODEL) {
          process.env.GROQ_MODEL = env.GROQ_MODEL;
        }
        try {
          await groqHandler(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: 'DEV_PROXY_ERROR',
              message: err instanceof Error ? err.message : 'Local Groq proxy failed.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devGroqProxyPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'motion-vendor': ['framer-motion'],
          'charts-vendor': ['recharts'],
          'export-vendor': ['html-to-image', 'jspdf'],
        },
      },
    },
  },
});
