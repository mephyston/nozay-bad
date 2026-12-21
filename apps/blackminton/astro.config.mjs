import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import { headersStatiques } from '../../scripts/headers-statiques.mjs';

// Environnement inliné au build, comme les autres applications (scripts/build-env.mjs).
const APP_ENV = process.env.PUBLIC_APP_ENV || 'production';

// L'espace adhérent, par où un adhérent entre sans code (RF-BLK-002).
const STOREFRONT_URL = process.env.PUBLIC_STOREFRONT_URL || 'http://localhost:4322';
if (APP_ENV !== 'development' && !process.env.PUBLIC_STOREFRONT_URL) {
  const message = `[blackminton] PUBLIC_STOREFRONT_URL absente pour un build « ${APP_ENV} » (voir scripts/build-env.mjs)`;
  if (process.env.CI) throw new Error(message);
  console.warn(`${message} : adresse locale utilisée.`);
}

// Le site public du club, où renvoie l'en-tête du portail.
const WEBSITE_URL = process.env.PUBLIC_WEBSITE_URL || 'http://localhost:4323';
if (APP_ENV !== 'development' && !process.env.PUBLIC_WEBSITE_URL) {
  const message = `[blackminton] PUBLIC_WEBSITE_URL absente pour un build « ${APP_ENV} » (voir scripts/build-env.mjs)`;
  if (process.env.CI) throw new Error(message);
  console.warn(`${message} : adresse locale utilisée.`);
}

export default defineConfig({
  output: 'server',
  // La barre d'outils de dev se pose sur les boutons du bas de l'écran.
  devToolbar: { enabled: false },
  // Pas de session Astro : l'identité vient de Cloudflare Access ou d'un cookie signé.
  session: false,
  adapter: cloudflare({ runtime: { mode: 'local' } }),
  integrations: [
    svelte(),
    headersStatiques({
      hstsMaxAge: 31536000,
      permissionsPolicy: 'geolocation=(), microphone=(), camera=()'
    })
  ],
  vite: {
    server: { strictPort: true },
    define: {
      'import.meta.env.PUBLIC_APP_ENV': JSON.stringify(APP_ENV),
      'import.meta.env.PUBLIC_APP_VERSION': JSON.stringify(process.env.VITE_APP_VERSION || 'dev'),
      'import.meta.env.PUBLIC_STOREFRONT_URL': JSON.stringify(STOREFRONT_URL),
      'import.meta.env.PUBLIC_WEBSITE_URL': JSON.stringify(WEBSITE_URL)
    },
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        'astro/assets/services/noop',
        'astro/app/manifest',
        'astro/logger/console',
        '@astrojs/svelte/server.js',
        'bits-ui',
        'mode-watcher',
        'svelte-sonner',
        'tailwind-merge',
        'tailwind-variants',
        '@internationalized/date',
        // Tirées par @nba/ui à la première page à îlot : découvertes tard, elles faisaient
        // réoptimiser Vite en pleine page, et le formulaire d'inscription restait inerte.
        '@lucide/svelte',
        '@lucide/svelte/icons/check',
        '@lucide/svelte/icons/chevron-down',
        '@lucide/svelte/icons/chevron-left',
        '@lucide/svelte/icons/chevron-right',
        '@lucide/svelte/icons/chevron-up',
        '@lucide/svelte/icons/minus',
        '@lucide/svelte/icons/more-horizontal',
        '@lucide/svelte/icons/panel-left',
        '@lucide/svelte/icons/search',
        '@lucide/svelte/icons/x',
        'astro/virtual-modules/transitions-events.js',
        'astro/virtual-modules/transitions-router.js',
        'astro/virtual-modules/transitions-swap-functions.js',
        'astro/virtual-modules/transitions-types.js',
        'jsqr',
        'qrcode-generator'
      ],
      exclude: ['astro:transitions', '@astrojs/cloudflare', '@nba/ui', '@nba/club-ui', '@nba/blackminton-ui']
    },
    ssr: { external: ['@astrojs/cloudflare'] }
  },
  server: { port: 4326 },
  srcDir: './src'
});
