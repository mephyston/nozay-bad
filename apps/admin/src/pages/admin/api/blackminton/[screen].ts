import { can } from '../../../../lib/guard';
import { creerRelais, identifiant, Refus, type Ecran } from '../../../../lib/relais';

/**
 * Les écrans de la soirée blackminton (RF-BLK-001 à 008).
 *
 * Une soirée se désigne par le rendez-vous de l'agenda qui la porte (`?event=`) :
 * c'est de l'agenda qu'on y arrive, et la soirée se crée à la première lecture.
 */

const REGLAGES = [
  'freePlayPriceCents', 'tournamentPriceCents', 'bothPriceCents',
  'freePlayStartsAt', 'freePlayEndsAt', 'tournamentStartsAt', 'tournamentEndsAt', 'finalsAt',
  'registrationOpensAt', 'registrationClosesAt', 'onsiteLimitAt', 'courts', 'matchMinutes',
  'revenueCategoryId', 'cashPaymentMethodId', 'cardPaymentMethodId', 'rulesHtml', 'contactEmail'
] as const;

const JOUEUR = ['firstName', 'lastName', 'formula', 'level', 'photoConsent'] as const;

const joueurs = (ids: unknown) => (Array.isArray(ids) ? ids.map((id: unknown) => identifiant(id, 'de joueur')) : []);

/** Seul un 404 dit que le rendez-vous a disparu ; un refus ou une panne se disent tels quels. */
const introuvable = (status: number) =>
  status === 404
    ? 'Soirée introuvable : le rendez-vous a peut-être été supprimé.'
    : status === 403
      ? "Vous n'avez pas accès à cette soirée."
      : 'Le serveur ne répond pas. Réessayez dans un instant.';

/**
 * La soirée demandée, ou à défaut la prochaine de l'agenda : l'entrée du menu y mène sans
 * passer par l'agenda, que le rôle Caissier·ère ne voit pas.
 */
async function soireeVisee(lire: Parameters<Ecran['charger']>[0], params: URLSearchParams): Promise<number> {
  if (params.get('event')) return identifiant(params.get('event'), "d'événement");
  const prochaine = await lire.detail('/blackminton/events/next');
  if (prochaine.status === 404) throw new Refus('Aucune soirée blackminton à venir dans l’agenda.');
  if (!prochaine.ok) throw new Refus(introuvable(prochaine.status));
  return identifiant((prochaine.data as { eventId: number }).eventId, "d'événement");
}

export const ECRANS: Record<string, Ecran> = {
  evening: {
    feature: 'blackminton',
    permission: 'blackminton:evenings:read',
    charger: async (lire, locals, params) => {
      const eventId = await soireeVisee(lire, params);
      const canReadAccounting = can(locals, 'accounting:config:read');
      const [soiree, categories, moyens] = await Promise.all([
        lire.detail(`/blackminton/events/${eventId}/evening`),
        canReadAccounting ? lire('/accounting/categories') : Promise.resolve([]),
        canReadAccounting ? lire('/accounting/payment-methods') : Promise.resolve([])
      ]);
      if (soiree.status === 400) throw new Refus("Ce rendez-vous de l'agenda n'est pas une soirée blackminton.");
      if (!soiree.ok) throw new Refus(introuvable(soiree.status));
      return {
        eventId,
        evening: soiree.data,
        // Une catégorie reçoit des recettes si elle a un compte de recette ; inactive, on ne la propose plus.
        categories: ((categories ?? []) as any[])
          .filter((c) => c.receiptAccountClassId != null && c.active !== false)
          .map((c) => ({ id: c.id, name: c.adminLabel })),
        // Les moyens de la clôture : espèces et SumUp, encore actifs.
        paymentMethods: ((moyens ?? []) as any[])
          .filter((m) => m.active !== false && (m.kind === 'cash' || m.kind === 'card'))
          .map((m) => ({ id: m.id, name: m.label, kind: m.kind })),
        canWrite: can(locals, 'blackminton:evenings:write'),
        canClose: can(locals, 'blackminton:evenings:close'),
        canReadAccounting
      };
    },
    ecritures: {
      // Irréversible : plus aucun paiement, la synthèse part en comptabilité (RF-BLK-004).
      close: {
        permission: 'blackminton:evenings:close',
        route: (data) => ({ chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/close`, method: 'POST', body: {} })
      },
      // Seules les clés présentes sont transmises : un champ absent garde sa valeur.
      settings: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/evening`,
          method: 'PUT',
          body: Object.fromEntries(REGLAGES.filter((cle) => data[cle] !== undefined).map((cle) => [cle, data[cle]]))
        })
      }
    }
  },
  registrations: {
    feature: 'blackminton',
    permission: 'blackminton:evenings:read',
    charger: async (lire, locals, params) => {
      const eventId = await soireeVisee(lire, params);
      const liste = await lire.detail(`/blackminton/events/${eventId}/registrations`);
      if (liste.status === 400) throw new Refus("Ce rendez-vous de l'agenda n'est pas une soirée blackminton.");
      if (!liste.ok) throw new Refus(introuvable(liste.status));
      return {
        eventId,
        roster: liste.data,
        canWrite: can(locals, 'blackminton:evenings:write'),
        canCollect: can(locals, 'blackminton:payments:write')
      };
    },
    ecritures: {
      // L'accueil (RF-BLK-004) : l'API refuse elle-même un joueur déjà réglé ou une soirée clôturée.
      // L'admin n'encaisse qu'en espèces : le retour de l'application SumUp ne revient pas dans
      // une PWA installée, SumUp passe donc par l'application caisse.
      pay: {
        permission: 'blackminton:payments:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/payments`,
          method: 'POST',
          body: { playerIds: joueurs(data.playerIds), method: 'cash' }
        })
      },
      offer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/offers`,
          method: 'POST',
          body: { playerIds: joueurs(data.playerIds) }
        })
      },
      cancelPayment: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/payments/${identifiant(data.paymentId, 'de paiement')}/cancel`,
          method: 'POST'
        })
      },
      // L'organisateur corrige, inscrit sur place, retire (RF-BLK-002).
      editPlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players/${identifiant(data.playerId, 'de joueur')}`,
          method: 'PUT',
          body: Object.fromEntries(JOUEUR.filter((cle) => data[cle] !== undefined).map((cle) => [cle, data[cle]]))
        })
      },
      addPlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players`,
          method: 'POST',
          body: Object.fromEntries([...JOUEUR, 'isMinor', 'email', 'registrantId', 'teamId'].filter((cle) => data[cle] !== undefined).map((cle) => [cle, data[cle]]))
        })
      },
      placePlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players/${identifiant(data.playerId, 'de joueur')}/team`,
          method: 'POST',
          body: { teamId: data.teamId === null ? null : identifiant(data.teamId, "d'équipe") }
        })
      },
      removePlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players/${identifiant(data.playerId, 'de joueur')}`,
          method: 'DELETE'
        })
      }
    }
  },
  // La formation des équipes (RF-BLK-005) : la proposition se relance par `essai`.
  teams: {
    feature: 'blackminton',
    permission: 'blackminton:evenings:read',
    charger: async (lire, locals, params) => {
      const eventId = await soireeVisee(lire, params);
      const essai = /^[0-9]{1,4}$/.test(params.get('essai') ?? '') ? params.get('essai') : '0';
      const formation = await lire.detail(`/blackminton/events/${eventId}/team-formation?essai=${essai}`);
      if (!formation.ok) throw new Refus(introuvable(formation.status));
      return { eventId, formation: formation.data, canWrite: can(locals, 'blackminton:evenings:write') };
    },
    ecritures: {
      applyFormation: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/team-formation`,
          method: 'POST',
          body: {
            completions: (Array.isArray(data.completions) ? data.completions : []).map((c: any) => ({ teamId: identifiant(c?.teamId, "d'équipe"), playerIds: joueurs(c?.playerIds) })),
            newTeams: (Array.isArray(data.newTeams) ? data.newTeams : []).map((t: any) => ({ playerIds: joueurs(t?.playerIds) }))
          }
        })
      },
      organizeTeam: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/teams/${identifiant(data.teamId, "d'équipe")}`,
          method: 'PUT',
          body: {
            ...(data.captainPlayerId !== undefined ? { captainPlayerId: data.captainPlayerId === null ? null : identifiant(data.captainPlayerId, 'de joueur') } : {}),
            ...(data.redrawName === true ? { redrawName: true } : {}),
            ...(typeof data.completable === 'boolean' ? { completable: data.completable } : {})
          }
        })
      },
      placePlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players/${identifiant(data.playerId, 'de joueur')}/team`,
          method: 'POST',
          body: { teamId: data.teamId === null ? null : identifiant(data.teamId, "d'équipe") }
        })
      },
      // Le glisser-déposer : un joueur ou tout un groupe, vers une équipe, une nouvelle, ou hors des équipes.
      movePlayers: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/team-moves`,
          method: 'POST',
          body: {
            playerIds: joueurs(data.playerIds),
            teamId: data.teamId === null || data.teamId === undefined ? null : identifiant(data.teamId, "d'équipe"),
            ...(data.newTeam === true ? { newTeam: true } : {})
          }
        })
      }
    }
  },
  // Le tournoi (RF-BLK-006, RF-BLK-007) : lancement, scores, lancement des finales.
  tournament: {
    feature: 'blackminton',
    permission: 'blackminton:evenings:read',
    charger: async (lire, locals, params) => {
      const eventId = await soireeVisee(lire, params);
      const tournoi = await lire.detail(`/blackminton/events/${eventId}/tournament`);
      if (!tournoi.ok) throw new Refus(introuvable(tournoi.status));
      return { eventId, tournament: tournoi.data, canWrite: can(locals, 'blackminton:evenings:write') };
    },
    ecritures: {
      launch: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/tournament`,
          method: 'POST',
          body: {}
        })
      },
      startFinals: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/tournament`,
          method: 'PUT',
          body: { startFinals: true }
        })
      },
      score: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/matches/${identifiant(data.matchId, 'de match')}/score`,
          method: 'POST',
          body: { scoreA: Number(data.scoreA), scoreB: Number(data.scoreB) }
        })
      },
      withdraw: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/tournament/teams/${identifiant(data.teamId, "d'équipe")}/withdraw`,
          method: 'POST'
        })
      }
    }
  }
};

export const { GET, POST } = creerRelais(ECRANS);
