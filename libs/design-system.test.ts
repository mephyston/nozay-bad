import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// Marche récursive renvoyant tous les fichiers d'un dossier.
function walkDir(dir: string, fileList: string[] = []): string[] {
  if (!fs.existsSync(dir)) return [];
  for (const file of fs.readdirSync(dir)) {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) walkDir(filePath, fileList);
    else fileList.push(filePath);
  }
  return fileList;
}

const repoRoot = path.resolve(__dirname, '..');

// Slices métier (Svelte) + pages Astro : le code applicatif qui DOIT consommer @nba/ui.
const scanTargets = [
  ...walkDir(path.join(repoRoot, 'libs/domains')).filter(f => f.endsWith('.svelte')),
  ...walkDir(path.join(repoRoot, 'apps/admin/src/pages')).filter(f => f.endsWith('.astro')),
  ...walkDir(path.join(repoRoot, 'apps/storefront/src/pages')).filter(f => f.endsWith('.astro')),
  // Les composants et layouts propres aux apps suivent les mêmes règles que leurs
  // pages : ce sont eux qui portaient les dernières couleurs de palette en dur,
  // précisément parce qu'ils échappaient au scan.
  ...walkDir(path.join(repoRoot, 'apps/admin/src/components')).filter(f => /\.(astro|svelte)$/.test(f)),
  ...walkDir(path.join(repoRoot, 'apps/admin/src/layouts')).filter(f => f.endsWith('.astro')),
  ...walkDir(path.join(repoRoot, 'apps/storefront/src/components')).filter(f => /\.(astro|svelte)$/.test(f)),
  ...walkDir(path.join(repoRoot, 'apps/storefront/src/layouts')).filter(f => f.endsWith('.astro')),
  ...['caisse', 'buvette', 'blackminton'].flatMap(app => walkDir(path.join(repoRoot, 'apps', app, 'src')).filter(f => /\.(astro|svelte)$/.test(f))),
  // Le site public passe par les mêmes règles : sans cette entrée il y échapperait
  // en silence, et c'est l'app la plus tentée d'écrire des couleurs en dur.
  ...walkDir(path.join(repoRoot, 'apps/website/src/pages')).filter(f => f.endsWith('.astro')),
  ...walkDir(path.join(repoRoot, 'apps/website/src/components')).filter(f => f.endsWith('.astro')),
  ...walkDir(path.join(repoRoot, 'apps/website/src/layouts')).filter(f => f.endsWith('.astro')),
];

// Documents imprimables autonomes : fond papier non theme-aware, palette littérale
// intentionnelle (le token destructive est quasi-noir en thème clair). Hors périmètre DS.
const STANDALONE_DOCUMENTS = /\[id\]\.astro$/;

function readLines(file: string): string[] {
  return fs.readFileSync(file, 'utf-8').split('\n');
}

function rel(file: string): string {
  return path.relative(repoRoot, file);
}

describe('Design System — usage rules', () => {
  it("DS1: pas de <select> brut (utiliser l'atome <Select> de @nba/ui)", () => {
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      if (/<select[\s>]/.test(content)) violations.push(rel(file));
    }
    expect(violations, `HTML brut interdit — <select> doit être <Select>:\n${violations.join('\n')}`).toEqual([]);
  });

  it("DS2: pas de recette d'en-tête inline (utiliser <PageHeader>)", () => {
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      if (/text-3xl font-bold tracking-tight/.test(content)) violations.push(rel(file));
    }
    expect(violations, `Bloc titre artisanal interdit — utiliser <PageHeader>:\n${violations.join('\n')}`).toEqual([]);
  });

  it("DS3: pas d'alerte destructive inline (utiliser <ErrorAlert> ou <Alert variant=\"destructive\">)", () => {
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      if (/bg-destructive\/15/.test(content)) violations.push(rel(file));
    }
    expect(violations, `Alerte destructive artisanale interdite:\n${violations.join('\n')}`).toEqual([]);
  });

  it('DS4: pas de couleur de palette brute (utiliser les tokens sémantiques success/warning/info/destructive)', () => {
    // purple/violet = variant "ai" du DS, toléré. Échappatoire ligne: commentaire ds-allow-palette
    // sur la ligne précédente ou la ligne elle-même.
    const palette = /\b(?:text|bg|border)-(?:emerald|rose|amber|blue|red|green|yellow|sky|indigo|teal|cyan|orange|lime)-[0-9]/;
    const violations: string[] = [];
    for (const file of scanTargets) {
      if (STANDALONE_DOCUMENTS.test(file)) continue;
      const lines = readLines(file);
      lines.forEach((line, i) => {
        if (!palette.test(line)) return;
        const allowed = /ds-allow-palette/.test(line) || (i > 0 && /ds-allow-palette/.test(lines[i - 1]));
        if (!allowed) violations.push(`${rel(file)}:${i + 1}`);
      });
    }
    expect(violations, `Palette brute interdite — utiliser les tokens sémantiques:\n${violations.join('\n')}`).toEqual([]);
  });

  it('DS4b: pas de gris de palette sans variante sombre (ils disparaissent en thème sombre)', () => {
    /*
     * Les gris échappaient à DS4, qui ne liste que les couleurs chromatiques. C'est
     * pourtant eux qui cassent le plus franchement : `text-gray-900` sur une carte sombre
     * donne du noir sur noir, et le texte devient simplement invisible. Un rouge mal
     * choisi reste lisible ; un gris, non.
     *
     * Trouvé le 2026-08-30 sur le dialogue de remise de chèques, signalé à l'usage —
     * « bleu sur noir, illisible ».
     *
     * Toléré quand la ligne porte une variante `dark:` : l'auteur a alors traité les deux
     * thèmes, ce qui est le fond de la règle. L'échappatoire `ds-allow-palette` vaut ici
     * comme pour DS4.
     */
    const gris = /\b(?:text|bg|border)-(?:gray|slate|zinc|neutral|stone)-[0-9]/;
    const violations: string[] = [];
    for (const file of scanTargets) {
      if (STANDALONE_DOCUMENTS.test(file)) continue;
      const lines = readLines(file);
      lines.forEach((line, i) => {
        if (!gris.test(line) || line.includes('dark:')) return;
        const allowed = /ds-allow-palette/.test(line) || (i > 0 && /ds-allow-palette/.test(lines[i - 1]));
        if (!allowed) violations.push(`${rel(file)}:${i + 1}`);
      });
    }
    expect(
      violations,
      `Gris de palette sans variante sombre — employer les tokens (foreground, muted-foreground, card…) :\n${violations.join('\n')}`
    ).toEqual([]);
  });

  it('DS5: <Badge> ne porte que des classes de layout (le style passe par variant/size/shape)', () => {
    // Seules ces utilités de disposition sont tolérées dans class= sur un <Badge>.
    const LAYOUT_ALLOWED = /^(shrink-0|grow-0|flex-1|w-full|w-fit|ml-auto|mr-auto|ml-[0-9.]+|mr-[0-9.]+|mt-[0-9.]+|mb-[0-9.]+|self-(start|end|center|auto)|sm:self-(start|end|center|auto)|col-span-[0-9]+|justify-self-.*|tabular-nums|font-outfit|uppercase|whitespace-nowrap|truncate|max-w-.*|min-w-.*|no-print|print:hidden)$/;
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      // Balises <Badge ...> (multiligne) avec un class= littéral.
      for (const m of content.matchAll(/<Badge\b[^>]*?\bclass="([^"{}]*)"/gs)) {
        const tokens = m[1].trim().split(/\s+/).filter(Boolean);
        const bad = tokens.filter(t => !LAYOUT_ALLOWED.test(t));
        if (bad.length) {
          const line = content.slice(0, m.index).split('\n').length;
          violations.push(`${rel(file)}:${line} → class de style interdite: ${bad.join(' ')}`);
        }
      }
    }
    expect(violations, `Surcharge de style sur <Badge> interdite — utiliser variant/size/shape:\n${violations.join('\n')}`).toEqual([]);
  });

  it("DS6: pas deux utilités d'affichage sans préfixe dans la même classe (tailwind-merge garde la dernière)", () => {
    /*
      `class="hidden md:flex font-bold flex items-center"` ne masque rien.

      Les composants de @nba/ui passent leur `class` par `cn()`, donc par
      `tailwind-merge`, qui résout les conflits en **gardant la dernière** utilité du
      groupe — ici `flex`, qui efface `hidden`. La cascade CSS, elle, aurait gardé
      `hidden` : la règle sortie en dernier de Tailwind. Le bouton se comporte donc
      autrement selon qu'il traverse `cn()` ou non, et le `flex` de trop ne se voit
      pas à la relecture.

      Constaté le 24/09/2026 sur les quatre écrans de configuration comptable : le
      bouton d'ajout, censé céder la place à la barre du bas sous 768 px, y restait.
    */
    const AFFICHAGE = new Set([
      'block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid',
      'table', 'inline-table', 'contents', 'flow-root', 'list-item', 'hidden'
    ]);
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      for (const m of content.matchAll(/\bclass="([^"{}]*)"/g)) {
        const trouvees = m[1].trim().split(/\s+/).filter(t => AFFICHAGE.has(t));
        if (trouvees.length > 1) {
          const line = content.slice(0, m.index).split('\n').length;
          violations.push(`${rel(file)}:${line} → ${trouvees.join(' + ')}`);
        }
      }
    }
    expect(
      violations,
      `Deux utilités d'affichage sans préfixe dans la même classe — n'en garder qu'une :\n${violations.join('\n')}`
    ).toEqual([]);
  });

  it('DS7: un champ de formulaire ne reçoit ni hauteur, ni marge verticale, ni corps de texte (voir lib/field.ts)', () => {
    /*
      La taille d'un champ s'écrit à un seul endroit, `libs/shared/ui/src/lib/field.ts` : 44 px au
      doigt, 32 px à la souris, et la même frontière pour tous. Un `class="h-9"` posé par un écran
      l'emporte sur l'atome (tailwind-merge garde la dernière) : le champ dépareille ses voisins, et
      la correction suivante de l'atome ne l'atteint plus. `<textarea>` brut suit la même règle —
      c'est `<Textarea>` qui porte la taille du texte.
    */
    const FIELD_TAG = /<(Input|Select|Textarea|SearchableCombobox|Combobox|ChoiceField|MultiChoiceField|DateTimeField)\b([^>]*?)\/?>/gs;
    const SIZING = /(^|[\s"'`{])((sm|md|lg):)?(!?)(h-(\d|\[|full|auto)|min-h-|py-|pt-|pb-|text-(xs|sm|base|lg|\[))/;
    const violations: string[] = [];
    for (const file of scanTargets) {
      const content = fs.readFileSync(file, 'utf-8');
      if (/<textarea[\s>]/.test(content)) violations.push(`${rel(file)} : <textarea> brut (utiliser <Textarea>)`);
      for (const m of content.matchAll(FIELD_TAG)) {
        const cls = /\bclass=("[^"]*"|\{[^}]*\})/.exec(m[2]);
        if (cls && SIZING.test(cls[1])) {
          const line = content.slice(0, m.index).split('\n').length;
          violations.push(`${rel(file)}:${line} <${m[1]} class=${cls[1]}>`);
        }
      }
    }
    expect(
      violations,
      `Taille de champ imposée par un écran — la retirer, l'atome la porte :\n${violations.join('\n')}`
    ).toEqual([]);
  });
});
