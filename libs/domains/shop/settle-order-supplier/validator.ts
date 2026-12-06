import { Type } from '@sinclair/typebox';

/** Un relevé de cordeur compte quelques dizaines de lignes : 200 couvre une saison. */
export const MAX_COMMANDES_POINTEES = 200;

export const settleOrderSupplierSchema = Type.Object({
  orderIds: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: MAX_COMMANDES_POINTEES, uniqueItems: true }),
  settled: Type.Boolean()
});
