import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import svelte from '@astrojs/svelte';
import AstroPWA from '@vite-pwa/astro';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';
import { satteriAlerts } from './plugins/markdown-alerts.mjs';
import { headersStatiques } from './plugins/headers-statiques.mjs';
import { buildCsp } from './src/lib/csp.ts';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Environnement inliné au build (chaque branche est buildée séparément) :
//  - 'development' via les scripts `dev:*`
//  - 'staging'     injecté par la CI sur la branche staging
//  - 'production'  par défaut (branche main)
const APP_ENV = process.env.PUBLIC_APP_ENV || 'production';
// Suffixe des icônes selon l'env : bandeau DEV / TEST baked dans le PNG.
const ICON_SUFFIX = APP_ENV === 'development' ? '-dev' : APP_ENV === 'staging' ? '-test' : '';

// Espace adhérent correspondant à cet environnement. Sert à prévisualiser la page
// qu'ouvrira une notification : l'admin doit pointer vers SON storefront, sinon un
// test depuis la staging enverrait vers la production.
//
// Les adresses viennent de `scripts/build-env.mjs` (une table par environnement, posée
// dans l'environnement du build par la CI) : aucun domaine n'est écrit ici. En
// développement, les trois applications tournent sur leurs ports locaux.
//
// Sans elles hors développement : la CI (`CI=true`) refuse — un bundle de production
// pointant sur localhost ne doit pas exister — ; un poste de développeur se contente
// d'un avertissement, pour que `nx build` reste le filet des gabarits Svelte.
const STOREFRONT_URL = process.env.PUBLIC_STOREFRONT_URL || 'http://localhost:4322';
const WEBSITE_URL = process.env.PUBLIC_WEBSITE_URL || 'http://localhost:4323';
if (APP_ENV !== 'development' && (!process.env.PUBLIC_STOREFRONT_URL || !process.env.PUBLIC_WEBSITE_URL)) {
  const message = `[admin] PUBLIC_STOREFRONT_URL et PUBLIC_WEBSITE_URL absents pour un build « ${APP_ENV} » (voir scripts/build-env.mjs)`;
  if (process.env.CI) throw new Error(message);
  console.warn(`${message} : adresses locales utilisées.`);
}

export default defineConfig({
  /*
   * Pages figées produites en `chemin.html`, et non `chemin/index.html`.
   *
   * Sous la forme répertoire, le service d'actifs de Cloudflare redirige `/admin/teams`
   * vers `/admin/teams/` avant de servir quoi que ce soit : mesuré en préproduction,
   * quatorze redirections pour vingt affichages. Un aller-retour de plus à chaque
   * navigation, gagné en supprimant le rendu — le compte n'y était pas.
   *
   * `trailingSlash: 'never'` dit la même chose au routeur d'Astro, pour que les liens
   * qu'il produit visent la forme réellement servie.
   */
  build: { format: 'file' },
  trailingSlash: 'never',
  output: 'server',
  markdown: {
    // Processeur par défaut d'Astro, redéclaré pour lui greffer le rendu des
    // encarts `> [!NOTE]` du centre d'aide et du CHANGELOG.
    processor: satteri({ hastPlugins: [satteriAlerts] })
  },
  // Pas de `prefetch` : le HTML de l'admin est servi en `private, no-store`
  // (cf. lib/security-headers.ts), donc une page préchargée ne serait pas stockée et
  // la requête serait perdue — tout en déclenchant côté serveur les appels API et D1
  // d'une page jamais visitée.
  /*
    Pas de session Astro : l'identité vient de Cloudflare Access, dont le middleware
    vérifie le jeton à chaque requête. Rien n'a jamais été stocké dans le pilote KV que
    l'adaptateur branchait par défaut ; `false` sort le runtime du paquet (Astro ≥ 7.2).
  */
  session: false,
  adapter: cloudflare({
    runtime: { mode: 'local' }
  }),
  integrations: [
    // Les pages figées échappent au middleware : leurs en-têtes passent par `_headers`.
    headersStatiques({ csp: buildCsp(WEBSITE_URL) }),
    svelte(),
    AstroPWA({
      registerType: 'autoUpdate',
      // L'admin est derrière Cloudflare Access. Par spécification, un manifest est
      // récupéré **sans cookies** : la requête arrivait donc à Access sans jeton et
      // recevait la page de connexion en HTML au lieu du JSON. `useCredentials` ajoute
      // crossorigin="use-credentials" à la balise, ce qui joint le cookie de session.
      // Les icônes, elles, restent à débloquer côté Access (politique Bypass) : iOS les
      // récupère hors du contexte authentifié lors de « Ajouter à l'écran d'accueil ».
      useCredentials: true,
      includeAssets: ['pwa/favicon.png', `pwa/apple-touch-icon${ICON_SUFFIX}.png`],
      // Le manifeste est servi à la demande par `src/pages/manifest.webmanifest.ts`,
      // d'après l'identité du club : rien à graver au build.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{css,js,svg,png,ico,txt}'],
        /*
         * Pas de repli de navigation, et c'est ce qui rend ce service worker installable.
         *
         * Par défaut, workbox enregistre une `NavigationRoute` liée à `/` via
         * `createHandlerBoundToURL`, qui **lève** quand l'URL n'est pas précachée. Or le
         * HTML est délibérément exclu de `globPatterns` : les pages de l'administration
         * sont nominatives, et les garder sur l'appareil contredirait le `no-store`
         * qu'elles portent. Le script échouait donc à l'évaluation, et le service worker
         * ne s'installait jamais — `autoUpdate` compris.
         *
         * Un repli n'aurait de sens que pour une application qui sait fonctionner hors
         * ligne. Celle-ci est derrière Cloudflare Access et lit une base : sans réseau,
         * une coquille vide n'apprendrait rien à personne.
         */
        navigateFallback: null,
        /*
         * Garde des navigations vers Cloudflare Access : renvoie sur /reconnexion une
         * navigation qu'un cookie périmé enverrait vers l'ancien domaine d'équipe. Écrit à la
         * main, chargé avant les routes de workbox (voir public/reauth-sw.js).
         */
        importScripts: ['/reauth-sw.js']
      }
    })
  ],
  vite: {
    /*
      `strictPort` vit ici et non dans `server` : c'est une option **Vite**, qu'Astro ne
      reconnaît pas dans sa propre configuration. Écrite au mauvais endroit, elle était
      ignorée en silence — et le serveur glissait donc sur le port suivant, ce que le
      commentaire ci-dessous voulait précisément empêcher.
    */
    server: { strictPort: true },
    define: {
      // Version publiée, transmise par la CI (semantic-release en préproduction, tag
      // promu en production). Plus de repli sur package.json : depuis la suppression de
      // @semantic-release/git, la version du dépôt est figée et serait donc fausse.
      'import.meta.env.PUBLIC_APP_VERSION': JSON.stringify(process.env.VITE_APP_VERSION || 'dev'),
      'import.meta.env.PUBLIC_APP_ENV': JSON.stringify(APP_ENV),
      'import.meta.env.PUBLIC_BUVETTE_URL': JSON.stringify(process.env.PUBLIC_BUVETTE_URL || 'http://localhost:4325'),
      'import.meta.env.PUBLIC_STOREFRONT_URL': JSON.stringify(STOREFRONT_URL),
      'import.meta.env.PUBLIC_WEBSITE_URL': JSON.stringify(WEBSITE_URL)
    },
    plugins: [tailwindcss()],
    /**
     * Alias explicites des paquets du dépôt.
     *
     * Astro sait dériver ces chemins de `compilerOptions.paths`, mais il le fait **au
     * démarrage du serveur** : ajouter un paquet oblige alors à redémarrer, et l'oubli se
     * manifeste par un « Cannot find module » qui désigne la page, pas la cause. Les
     * déclarer ici rend la résolution indépendante de l'ordre des opérations — et le
     * fichier énumère de toute façon déjà ces paquets un peu plus bas.
     */
    resolve: {
      alias: {
        '@nba/teams-api': path.resolve(__dirname, '../../libs/domains/teams/index.ts'),
        // Liste fermée des championnats, partagée. Alias étroit plutôt que le barrel `@nba/teams-api`, qui tire tout le serveur du domaine.
        '@nba/teams/championship': path.resolve(__dirname, '../../libs/domains/teams/shared/championship.ts'),
        // Liste fermée des fonctions au club, partagée ; alias étroit plutôt que le barrel.
        '@nba/members/club-functions': path.resolve(__dirname, '../../libs/domains/members/shared/club-functions.ts'),
        '@nba/members/membership-status': path.resolve(__dirname, '../../libs/domains/members/shared/membership-status.ts'),
        '@nba/teams-ui': path.resolve(__dirname, '../../libs/domains/teams/shared/ui.ts'),
        '@nba/club-ui': path.resolve(__dirname, '../../libs/domains/club/shared/ui.ts'),
        '@nba/club/settings': path.resolve(__dirname, '../../libs/domains/club/shared/settings-api.ts')
      }
    },
    optimizeDeps: {
      /*
        Même défaut que le site public et l'espace adhérent : le rendu Svelte côté serveur
        et quelques dépendances des composants ne sont découverts qu'au premier rendu,
        Vite ré-optimise et renomme ses chunks, et le worker SSR de Cloudflare réclame
        l'ancien (« The file does not exist at …/deps_ssr/… ») : le serveur mourait
        avant d'être prêt.
      */
      include: [
        'astro/assets/services/noop',
        'astro/app/manifest',
        'astro/logger/console',
        '@astrojs/svelte/server.js',
        /*
          Exclure `@astrojs/cloudflare` ne couvre pas ce sous-chemin, qui était donc
          pré-bundlé — mais découvert seulement au premier rendu. Vite ré-optimisait,
          renommait le chunk, et le worker SSR réclamait encore l'ancien : « The file
          does not exist at …/deps_ssr/@astrojs_cloudflare_entrypoints_server.js ».
          Le serveur mourait à chaque changement d'imports d'un écran. Le déclarer
          d'avance le fait entrer dans le premier pré-bundle.
        */
        '@astrojs/cloudflare/entrypoints/server.js',
        'bits-ui',
        'mode-watcher',
        'svelte-sonner',
        'tailwind-merge',
        'tailwind-variants',
        '@internationalized/date',
        'drizzle-orm',
        'drizzle-orm/sqlite-core'
      ],
      exclude: [
        'astro:transitions',
        '@astrojs/cloudflare',
        '@nba/ui',
        '@nba/members-ui',
        '@nba/accounting-ui',
        '@nba/expenses-ui',
        '@nba/shop-ui',
        '@nba/buvette-ui',
        '@nba/notifications-ui',
        '@nba/iam',
        '@nba/iam-ui',
        '@nba/announcements-ui', '@nba/cms-ui', '@nba/schedules-ui', '@nba/events-ui', '@nba/teams-ui', '@nba/club-ui', '@nba/blackminton-ui'
      ]
    },
    ssr: {
      external: ['@astrojs/cloudflare']
    }
  },
  // Port fixe et strict.
  //
  // Sans `strictPort`, Astro glisse en silence sur le port suivant quand le sien est
  // pris : lancer les trois applications dans le désordre les décale d'un cran chacune
  // et l'on se retrouve avec le storefront sur le port du site. Mieux vaut un échec
  // franc, qui dit lequel des serveurs tourne déjà.
  server: { port: 4321 },
  srcDir: './src'
});
