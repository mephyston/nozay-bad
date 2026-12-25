import { type Db, AppError } from '@nba/db';
import { sanitizeRichText, CMS_PROFILE } from '@nba/html';
import { bumpContentVersion } from '../../shared/cache-version';
import { isPinned } from '../../shared/pinning';
import { UpdatePostRepository } from './repository';
import type { UpdatePostInput, UpdatePostOutput } from './dto';

/**
 * Modifie une actualité.
 *
 * Le slug n'est volontairement pas modifiable : une actualité publiée est partagée par
 * lien et référencée telle quelle. Changer son adresse casserait les deux, pour un
 * gain esthétique nul.
 */
export async function updatePost(
  db: Db,
  input: UpdatePostInput,
  now: Date = new Date()
): Promise<UpdatePostOutput> {
  const repo = new UpdatePostRepository();

  const post = await repo.findById(db, input.postId);
  if (!post) throw new AppError('Actualité introuvable', 404);

  // Un brouillon n'apparaît pas à la une : l'épingler retirerait l'épingle de l'article qui y est, pour rien.
  if (input.pinned && post.status !== 'published') throw new AppError('Publiez l\'actualité avant de la mettre à la une.', 400);

  const values: Partial<typeof post> = {
    title: input.title ?? post.title,
    excerpt: input.excerpt === undefined ? post.excerpt : input.excerpt,
    bodyHtml: input.bodyHtml === undefined ? post.bodyHtml : sanitizeRichText(input.bodyHtml, CMS_PROFILE),
    coverMediaId: input.coverMediaId === undefined ? post.coverMediaId : input.coverMediaId,
    seoTitle: input.seoTitle === undefined ? post.seoTitle : input.seoTitle,
    seoDescription: input.seoDescription === undefined ? post.seoDescription : input.seoDescription,
    visibility: input.visibility ?? post.visibility,
    eventId: input.eventId === undefined ? post.eventId : input.eventId,
    // C'est ce champ qui range l'actualité dans le fil : le reculer fait remonter un
    // article ressaisi à la place des faits qu'il raconte, et non à celle de sa saisie.
    publishedAt: input.publishedAt === undefined ? post.publishedAt : input.publishedAt,
    // Réépingler un article dont l'épingle a expiré la réarme pour 30 jours ; une épingle encore valable garde sa date.
    pinnedAt: input.pinned === undefined ? post.pinnedAt : input.pinned ? (isPinned(post.pinnedAt, now) ? post.pinnedAt : now) : null,
    updatedAt: now
  };

  await db.batch(repo.buildUpdateStatements(db, post.id, values, input.categoryIds, input.pinned === true) as never);
  if (post.status === 'published') await bumpContentVersion(db, now);

  const updated = await repo.findById(db, post.id);
  if (!updated) throw new AppError('Actualité introuvable', 404);
  return updated;
}
