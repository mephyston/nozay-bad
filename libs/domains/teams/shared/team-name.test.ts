import { describe, expect, it } from 'vitest';
import { teamName } from './team-name';

const club = { teamPrefix: 'XYZ91', department: '91' };

describe('nom des équipes', () => {
  it('dérive du numéro, jamais saisi', () => {
    expect(teamName({ teamPrefix: 'CLUB', department: '' }, { championship: 'icr_seniors', number: 1 })).toBe('CLUB-1');
    expect(teamName(club, { championship: 'icr_seniors', number: 3 })).toBe('XYZ91-3');
  });

  it('garde le numéro du département en régional', () => {
    expect(teamName(club, { championship: 'icr_seniors', number: 1 })).toBe('XYZ91-1');
  });

  it('retire le numéro du département en départemental', () => {
    expect(teamName(club, { championship: 'icd_mixte', number: 2 })).toBe('XYZ-2');
    expect(teamName(club, { championship: 'icd_masculin', number: 1 })).toBe('XYZ-1');
    expect(teamName(club, { championship: 'icd_veterans', number: 1 })).toBe('XYZ-1');
  });

  it("la 1 du régional et la 1 des vétérans ne portent plus le même nom", () => {
    expect(teamName(club, { championship: 'icr_seniors', number: 1 })).not.toBe(
      teamName(club, { championship: 'icd_veterans', number: 1 })
    );
  });

  it('laisse intact un préfixe qui ne finit pas par le département', () => {
    expect(teamName({ teamPrefix: 'XYZ', department: '91' }, { championship: 'icd_mixte', number: 1 })).toBe('XYZ-1');
    expect(teamName({ teamPrefix: 'XYZ91', department: '' }, { championship: 'icd_mixte', number: 1 })).toBe('XYZ91-1');
    expect(teamName({ teamPrefix: '91', department: '91' }, { championship: 'icd_mixte', number: 1 })).toBe('91-1');
  });
});
