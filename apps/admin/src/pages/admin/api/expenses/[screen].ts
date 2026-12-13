import { can } from '../../../../lib/guard';
import { creerRelais, identifiant, type Ecran, type Lecteur } from '../../../../lib/relais';
import { currentSeasonCode, sortSeasons } from '../../../../lib/seasons';

/**
 * Les écrans du domaine « notes de frais ».
 *
 * Le formulaire de dépôt de l'espace adhérent n'y figure pas : il vit dans le storefront
 * et écrit vers sa propre page.
 */

/** Saison de l'URL, ou l'active de la configuration à défaut ; liste triée pour le sélecteur. */
async function saison(lire: Lecteur, params: URLSearchParams) {
  const seasons: any[] = sortSeasons((await lire('/accounting/seasons')) ?? []);
  const demandee = params.get('season') ?? '';
  const season = demandee || currentSeasonCode(seasons) || '25-26';
  return { seasons, season, isClosed: Boolean(seasons.find((s: any) => s.id === season)?.closed) };
}

export const ECRANS: Record<string, Ecran> = {
  /*
    Une pièce jointe, contenu compris. La liste n'en transporte que le résumé : la
    visionneuse vient chercher ici celle qu'on ouvre, et elle seule.
  */
  justificatif: {
    feature: 'expenses',
    permission: 'expenses:reports:read',
    charger: async (lire, _locals, params) => {
      const note = identifiant(params.get('id'), 'de note de frais');
      const piece = identifiant(params.get('piece'), 'de pièce jointe');
      const lu = await lire.detail(`/expenses/${note}/attachments/${piece}`);
      if (!lu.ok) throw new Error(`pièce jointe illisible (${lu.status})`);
      return { piece: lu.data };
    }
  },
  list: {
    feature: 'expenses',
    permission: 'expenses:reports:read',
    charger: async (lire, locals, params) => {
      const saisonnier = await saison(lire, params);
      const s = encodeURIComponent(saisonnier.season);

      const [notes, categories, adherents] = await Promise.all([
        lire(`/expenses?season=${s}`),
        lire('/accounting/categories'),
        lire(`/members?limit=1000&season=${s}`)
      ]);

      return {
        ...saisonnier,
        /*
          L'écran parle de `amount` et `category` là où l'API rend `amountCents` et
          `categoryId`. La traduction vivait dans la page ; elle est reprise telle quelle,
          renommer des champs n'étant pas le sujet d'une conversion en coquille.
        */
        expenses: (notes ?? []).map((exp: any) => ({
          ...exp,
          amount: exp.amountCents,
          category: exp.categoryId
        })),
        categories: categories ?? [],
        members: adherents ?? [],
        canApprove: can(locals, 'expenses:reports:approve'),
        canWrite: can(locals, 'expenses:reports:write')
      };
    },
    ecritures: {
      /*
        Le dépôt d'une note. Le corps est celui que le formulaire compose — il porte
        `amount` en centimes, nom qu'exige le validateur depuis qu'il a cessé de tolérer
        `amountCents`.
      */
      expense: {
        permission: 'expenses:reports:write',
        route: (data) => ({ chemin: '/expenses', method: 'POST', body: data.data })
      },
      update: {
        permission: 'expenses:reports:write',
        route: (data) => ({
          chemin: `/expenses/${identifiant(data.id, 'de note de frais')}`,
          method: 'PUT',
          body: data.updates
        })
      },
      /*
        Approuver, refuser et annuler relèvent d'un droit distinct de la rédaction : ce
        n'est pas celui qui dépense qui valide.
      */
      ...Object.fromEntries(
        (['approve', 'reject', 'cancel'] as const).map((action) => [
          action,
          {
            permission: 'expenses:reports:approve' as const,
            route: (data: any) => ({
              chemin: `/expenses/${identifiant(data.id, 'de note de frais')}/${action}`,
              method: 'POST',
              // Virement ou espèces : l'API refuse toute autre valeur.
              ...(action === 'approve' && data.paidWith ? { body: { paidWith: data.paidWith } } : {})
            })
          }
        ])
      )
    }
  }
};

export const { GET, POST } = creerRelais(ECRANS);
