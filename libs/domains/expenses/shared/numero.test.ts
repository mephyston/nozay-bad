import { describe, expect, it } from 'vitest';
import { numeroDeNote } from './numero';

describe('numeroDeNote', () => {
  it('complète à quatre chiffres, sans tronquer au-delà', () => {
    expect(numeroDeNote(21)).toBe('NDF-0021');
    expect(numeroDeNote(12345)).toBe('NDF-12345');
  });
});
