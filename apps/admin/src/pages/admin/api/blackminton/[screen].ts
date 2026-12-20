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
  'freePlayStartsAt', 'freePlayEndsAt', 'tournamentStartsAt', 'tournamentEndsAt',
  'registrationOpensAt', 'registrationClosesAt', 'onsiteLimitAt', 'courts', 'matchMinutes',
  'revenueCategoryId', 'rulesHtml'
] as const;

const JOUEUR = ['firstName', 'lastName', 'formula', 'level', 'photoConsent'] as const;

/** Seul un 404 dit que le rendez-vous a disparu ; un refus ou une panne se disent tels quels. */
const introuvable = (status: number) =>
  status === 404
    ? 'Soirée introuvable : le rendez-vous a peut-être été supprimé.'
    : status === 403
      ? "Vous n'avez pas accès à cette soirée."
      : 'Le serveur ne répond pas. Réessayez dans un instant.';

export const ECRANS: Record<string, Ecran> = {
  evening: {
    feature: 'blackminton',
    permission: 'blackminton:evenings:read',
    charger: async (lire, locals, params) => {
      const eventId = identifiant(params.get('event'), "d'événement");
      const canReadAccounting = can(locals, 'accounting:config:read');
      const [soiree, categories] = await Promise.all([
        lire.detail(`/blackminton/events/${eventId}/evening`),
        canReadAccounting ? lire('/accounting/categories') : Promise.resolve([])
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
        canWrite: can(locals, 'blackminton:evenings:write'),
        canReadAccounting
      };
    },
    ecritures: {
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
      const eventId = identifiant(params.get('event'), "d'événement");
      const liste = await lire.detail(`/blackminton/events/${eventId}/registrations`);
      if (liste.status === 400) throw new Refus("Ce rendez-vous de l'agenda n'est pas une soirée blackminton.");
      if (!liste.ok) throw new Refus(introuvable(liste.status));
      return { eventId, roster: liste.data, canWrite: can(locals, 'blackminton:evenings:write') };
    },
    ecritures: {
      // L'accueil (RF-BLK-004) : l'API refuse elle-même un joueur déjà réglé ou une soirée clôturée.
      pay: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/payments`,
          method: 'POST',
          body: {
            playerIds: Array.isArray(data.playerIds) ? data.playerIds.map((id: unknown) => identifiant(id, 'de joueur')) : [],
            method: data.method
          }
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
      removePlayer: {
        permission: 'blackminton:evenings:write',
        route: (data) => ({
          chemin: `/blackminton/events/${identifiant(data.eventId, "d'événement")}/players/${identifiant(data.playerId, 'de joueur')}`,
          method: 'DELETE'
        })
      }
    }
  }
};

export const { GET, POST } = creerRelais(ECRANS);
