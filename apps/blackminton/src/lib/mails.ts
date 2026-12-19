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
