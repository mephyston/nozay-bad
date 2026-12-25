import { describe, it, expect, beforeEach } from 'vitest';
import { setupMockDb } from '@nba/db/test-utils';
import { type Db } from '@nba/db';
import { createPost } from '../create-post/handler';
import { publishPost } from '../publish-post/handler';
import { listPosts } from '../list-posts/handler';
import { updatePost } from './handler';

const AUTHOR = { email: 'communication@example.org', name: 'Communication' };
const JOUR = 86_400_000;
const T0 = new Date('2027-01-02T10:00:00Z');

/** L'actualité à la une de l'espace adhérent : une seule, et pour 30 jours. */
describe('actualité à la une', () => {
  let db: Db;
  beforeEach(async () => {
    ({ db } = await setupMockDb());
  });

  const publiee = async (title: string) => {
    const post = await createPost(db, { title }, AUTHOR);
    await publishPost(db, { postId: post.id, published: true });
    return post.id;
  };
  const aLaUne = async (now: Date) => (await listPosts(db, { status: 'published', pinned: true }, now)).posts.map((p) => p.title);

  it('épingler un article dépingle le précédent', async () => {
    const a = await publiee('Soirée raclette');
    const b = await publiee('Soirée blackminton');
    await updatePost(db, { postId: a, pinned: true }, T0);
    expect(await aLaUne(T0)).toEqual(['Soirée raclette']);
    await updatePost(db, { postId: b, pinned: true }, T0);
    expect(await aLaUne(T0)).toEqual(['Soirée blackminton']);
    await updatePost(db, { postId: b, pinned: false }, T0);
    expect(await aLaUne(T0)).toEqual([]);
  });

  it('refuse un brouillon, et laisse la une en place', async () => {
    const a = await publiee('Soirée raclette');
    await updatePost(db, { postId: a, pinned: true }, T0);
    const brouillon = await createPost(db, { title: 'Brouillon' }, AUTHOR);
    await expect(updatePost(db, { postId: brouillon.id, pinned: true }, T0)).rejects.toThrow(/Publiez/);
    expect(await aLaUne(T0)).toEqual(['Soirée raclette']);
  });

  it("quitte la une au bout de 30 jours, et un nouvel épinglage la réarme", async () => {
    const a = await publiee('Soirée blackminton');
    await updatePost(db, { postId: a, pinned: true }, T0);
    expect(await aLaUne(new Date(T0.getTime() + 30 * JOUR))).toEqual(['Soirée blackminton']);
    const plusTard = new Date(T0.getTime() + 31 * JOUR);
    expect(await aLaUne(plusTard)).toEqual([]);
    // Modifier autre chose ne réarme pas l'épingle.
    await updatePost(db, { postId: a, title: 'Soirée blackminton : inscriptions' }, plusTard);
    expect(await aLaUne(plusTard)).toEqual([]);
    await updatePost(db, { postId: a, pinned: true }, plusTard);
    expect(await aLaUne(plusTard)).toEqual(['Soirée blackminton : inscriptions']);
  });
});
