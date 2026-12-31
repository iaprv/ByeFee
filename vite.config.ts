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
            const heroHtml = `<div class="relative min-h-[100dvh] bg-[var(--bg-page)] text-black overflow-x-clip"><div class="relative z-10"><div class="sticky top-[max(12px,env(safe-area-inset-top))] sm:top-[20px] z-50 w-full px-3 sm:px-6 lg:px-10 pl-[62px] sm:pl-[86px] pr-[62px] sm:pr-[86px] pointer-events-none"><div class="max-w-[1220px] mx-auto relative pointer-events-auto"><header class="liquid-glass-nav h-[48px] sm:h-[56px] rounded-full pl-4 pr-2 sm:pl-6 sm:pr-2.5 flex items-center justify-between gap-2 sm:gap-4"><a href="#home" aria-label="ByeFee Home" class="inline-flex items-center shrink-0 py-1"><picture class="inline-flex items-center shrink-0"><source srcset="/assets/byefee-logo.webp" type="image/webp" /><img src="/assets/byefee-logo.png" alt="ByeFee" width="400" height="122" decoding="async" class="byefee-logo block w-auto select-none shrink-0 h-[19px] sm:h-[22px]" /></picture></a><a href="#/auth" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-4 h-9 text-[13px] font-medium">Login</a></header></div></div><main class="min-h-[100dvh]"><section id="home" class="max-w-[1600px] mx-auto px-5 sm:px-10 lg:px-16 xl:px-24 pt-8 sm:pt-14 lg:pt-16 pb-8 sm:pb-10 min-h-[calc(100dvh-76px)] flex flex-col justify-between gap-10"><div class="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 sm:gap-10 lg:gap-8 my-auto"><div class="hero-copy lg:col-span-6 xl:col-span-6 flex flex-col items-start"><div class="inline-flex items-center gap-2 sm:gap-2.5 mb-5 sm:mb-6 text-[12px] sm:text-[13px] font-medium text-black"><span>No bank login · No UPI PIN · No SMS reading</span></div><h1 class="font-display font-bold text-[clamp(2.35rem,5.4vw,4.75rem)] leading-[1.02] tracking-[-0.045em] text-black text-balance mb-5 sm:mb-6 max-w-[13ch]">Cancel smarter, save faster</h1><p class="font-body text-[clamp(1rem,1.4vw,1.1875rem)] leading-[1.52] tracking-[-0.015em] text-black max-w-[44ch] mb-7 sm:mb-8">Add your subscriptions and free trials, see the last safe day to cancel, and leave before you are charged with ByeFee.</p><a href="#/dashboard" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-6 py-3.5 text-[15px] font-medium">Get Started Now</a></div><div class="lg:col-span-6 xl:col-span-6 flex items-center justify-center lg:justify-end"><div aria-hidden="true" class="w-full h-[320px] sm:h-[460px] lg:h-[540px] xl:h-[580px] rounded-[24px]"></div></div></div><div class="hero-logos w-full pt-8 sm:pt-10 pb-4 sm:pb-6 border-t border-black/[0.08]"><p class="text-center text-[12px] sm:text-[13px] font-medium text-black mb-6 sm:mb-7 px-2">Track plans from the apps you use. ByeFee is not affiliated with them.</p><ul class="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 lg:gap-x-14 xl:gap-x-24 gap-y-4 sm:gap-y-5 font-display font-bold text-[16px] sm:text-[18px] tracking-[-0.02em] text-black"><li>Netflix</li><li>Spotify</li><li>Prime Video</li><li>JioHotstar</li><li>YouTube</li></ul></div></section></main></div></div>`;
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
          theme_color: '#ffffff',
          background_color: '#ffffff',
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
            '**/wallet3d-*.js',
            '**/tesseract*',
            '**/firebase-*.js',
            '**/index.esm-*.js',
            '**/assets/aistudio/**',
            '**/_headers',
          ],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(wallet3d|firebase|index\.esm)-.*\.js$/,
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
        'three',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/environments/RoomEnvironment.js',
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
      allowedHosts: true as const,
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
    },
  };
});
