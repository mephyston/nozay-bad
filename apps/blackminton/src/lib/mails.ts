import type { ClubMailIdentity, Mail } from '@nba/mailer';

export function codeMail(clubName: string, code: string): Mail {
  return {
    subject: `Votre code blackminton : ${code}`,
    text: `Votre code pour vous inscrire à la soirée blackminton ${clubName} est : ${code}\n\nIl expire dans 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
    html: `<p>Votre code pour vous inscrire à la soirée blackminton ${clubName} :</p><p style="font-size:32px;font-weight:700;letter-spacing:6px">${code}</p><p>Il expire dans 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`
  };
}

export function mailClub(locals: App.Locals): ClubMailIdentity {
  const s = locals.club?.settings;
  return {
    name: s?.name || 'votre club',
    senderName: s?.senderName || s?.name || 'Blackminton',
    contactEmail: s?.contactEmail || '',
    membershipUrl: '',
    signature: s?.emailSignature || s?.name || ''
  };
}

const FORMULES: Record<string, string> = { free_play: 'jeu libre', tournament: 'tournoi', both: 'jeu libre et tournoi' };
const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`;
const ENTITES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
/** Noms et titre sont saisis par des inconnus : tout passe par ici avant le HTML, liens compris. */
export const escape = (s: string) => s.replace(/[&<>"'`]/g, (c) => ENTITES[c]);

interface Ligne {
  firstName: string;
  lastName: string;
  formula: string;
  priceCents: number;
}

/**
 * À l'inscripteur : les joueurs qu'il vient d'inscrire, et ce qu'il paiera sur place pour
 * toute son inscription, joueurs des démarches précédentes compris.
 */
export function confirmationMail(eveningTitle: string, players: Ligne[], total: number, portalUrl: string): Mail {
  const lignes = players.map((p) => `${p.firstName} ${p.lastName} : ${FORMULES[p.formula]}, ${euros(p.priceCents)}`);
  return {
    subject: `Inscription confirmée : ${eveningTitle}`,
    text: `Votre inscription est enregistrée.\n\n${lignes.join('\n')}\n\nÀ payer sur place : ${euros(total)}.\n\nPour la consulter ou la modifier : ${portalUrl}`,
    html: `<p>Votre inscription à <strong>${escape(eveningTitle)}</strong> est enregistrée.</p><ul>${lignes.map((l) => `<li>${escape(l)}</li>`).join('')}</ul><p>À payer sur place : <strong>${euros(total)}</strong>, en espèces ou par carte.</p><p><a href="${escape(portalUrl)}">Consulter ou modifier mon inscription</a></p>`
  };
}

/** À un adulte inscrit par un autre : il garde la main sur son inscription (RF-BLK-002). */
export function addedMail(eveningTitle: string, by: string, player: Ligne, portalUrl: string): Mail {
  const detail = `${FORMULES[player.formula]}, ${euros(player.priceCents)} à payer sur place`;
  return {
    subject: `${by} vous a inscrit : ${eveningTitle}`,
    text: `${by} vous a inscrit à ${eveningTitle} (${detail}).\n\nVous pouvez consulter, modifier ou annuler votre inscription en vous connectant avec cette adresse : ${portalUrl}\n\nSi vous ne connaissez pas cette personne, annulez simplement l'inscription.`,
    html: `<p><strong>${escape(by)}</strong> vous a inscrit à <strong>${escape(eveningTitle)}</strong> (${escape(detail)}).</p><p>Vous pouvez consulter, modifier ou annuler votre inscription en vous connectant avec cette adresse :</p><p><a href="${escape(portalUrl)}">${escape(portalUrl)}</a></p><p>Si vous ne connaissez pas cette personne, annulez simplement l'inscription.</p>`
  };
}
