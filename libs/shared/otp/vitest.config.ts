import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    name: 'shared-otp',
    globals: true,
    // Projet à fichier séparé : il n'hérite PAS du `setupFiles` de la config racine.
    setupFiles: [path.resolve(__dirname, '../../..', 'vitest.setup.clock.ts')],
    // Environnement Node : le code tourne dans les Workers, sans DOM.
    environment: 'node'
  }
});
