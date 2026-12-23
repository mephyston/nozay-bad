import { describe, it, expect } from 'vitest';
import { errors } from 'jose';
import { passingFailure } from './access-reauth';

// Une panne passagère ne doit pas effacer la session : le bénévole redemanderait un code.
describe('tri des refus de jeton Access', () => {
  it('fait réessayer quand les clés de signature sont injoignables', () => {
    expect(passingFailure(new TypeError('fetch failed'))).toBe(true);
    expect(passingFailure(new errors.JWKSTimeout())).toBe(true);
    expect(passingFailure(new errors.JWKSNoMatchingKey())).toBe(true);
    expect(passingFailure(new errors.JOSEError('Expected 200 OK from the JSON Web Key Set HTTP response'))).toBe(true);
  });

  it("relance la connexion pour un jeton expiré, d'un autre domaine ou d'une autre application", () => {
    expect(passingFailure(new errors.JWTExpired('"exp" claim timestamp check failed', {}))).toBe(false);
    expect(passingFailure(new errors.JWTClaimValidationFailed('unexpected "iss" claim value', {}))).toBe(false);
    expect(passingFailure(new errors.JWSSignatureVerificationFailed())).toBe(false);
  });
});
