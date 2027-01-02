import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'prerender-home-html',
        apply: 'build',
        transformIndexHtml: {
          order: 'pre',
          handler(html: string) {
            const heroHtml = `<div class="relative min-h-[100dvh] bg-[var(--bg-page)] text-black overflow-x-clip"><div class="relative z-10"><div class="sticky top-[max(12px,env(safe-area-inset-top))] sm:top-[20px] z-50 w-full px-3 sm:px-6 lg:px-10 pl-[62px] sm:pl-[86px] pr-[62px] sm:pr-[86px] pointer-events-none"><div class="w-fit max-w-full mx-auto relative pointer-events-auto"><header class="liquid-glass-nav h-[42px] sm:h-[46px] rounded-full pl-3.5 pr-1.5 sm:pl-4 sm:pr-1.5 flex items-center justify-between gap-2.5 sm:gap-3.5"><a href="/" aria-label="ByeFee Home" class="inline-flex items-center shrink-0 py-0.5"><picture class="inline-flex items-center shrink-0"><source srcset="/assets/byefee-logo.webp" type="image/webp" /><img src="/assets/byefee-logo.png" alt="ByeFee" width="400" height="122" decoding="async" class="byefee-logo block w-auto select-none shrink-0 h-[17px] sm:h-[19px]" /></picture></a><a href="/auth" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-3.5 h-8 text-[12px] font-medium">Login</a></header></div></div><main class="min-h-[100dvh]"><section id="home" class="max-w-[960px] mx-auto px-5 sm:px-8 pt-8 sm:pt-16 pb-10 sm:pb-14"><div class="flex flex-col items-center text-center w-full max-w-[720px] mx-auto"><h1 class="font-display font-bold text-[clamp(2rem,5vw,3.75rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-5 sm:mb-6 max-w-[16ch] mx-auto">Never pay for a forgotten subscription again</h1><a href="/dashboard" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-7 min-h-[48px] h-[52px] text-[16px] font-medium mb-3">Add my subscription</a><p class="text-[14px] font-medium text-black/75">Free. No sign-up. No bank details.</p></div></section></main></div></div>`;
            return html.replace('<div id="root"></div>', `<div id="root">${heroHtml}</div><!--/prerender-->`);
          },
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: '/',
          name: 'ByeFee — Cancel smarter, save faster',
          short_name: 'ByeFee',
          description:
            'Track subscriptions and free trials in India, see cancel-by dates, and export calendar reminders before you are charged.',
          theme_color: '#0a0a0a',
          background_color: '#0a0a0a',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff,woff2}'],
          globIgnores: [
            '**/byefee-final.zip',
            '**/*.zip',
            '**/tesseract*',
            '**/firebase-*.js',
            '**/index.esm-*.js',
            '**/assets/aistudio/**',
            '**/_headers',
          ],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(firebase|index\.esm)-.*\.js$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'byefee-lazy-modules-cache',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'strip-public-dumps-from-dist',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          const aistudioDir = path.join(distDir, 'assets', 'aistudio');
          if (fs.existsSync(aistudioDir)) {
            fs.rmSync(aistudioDir, {recursive: true, force: true});
          }
          const walk = (dir: string) => {
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
              const fullPath = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                if (entry.name === 'aistudio') {
                  fs.rmSync(fullPath, {recursive: true, force: true});
                  continue;
                }
                walk(fullPath);
              } else if (
                entry.name.endsWith('.zip') ||
                /^Paste_/i.test(entry.name) ||
                /codebase/i.test(entry.name)
              ) {
                fs.rmSync(fullPath, {force: true});
              }
            }
          };
          walk(distDir);
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore/lite',
      ],
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
              return 'react-vendor';
            }
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      allowedHosts: process.env.DISABLE_HMR === 'true' ? (true as const) : ['localhost', '127.0.0.1'],
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: process.env.DISABLE_HMR === 'true' ? (true as const) : ['localhost', '127.0.0.1'],
    },
  };
});
