import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { encryptLocked, isLockedReady } from '../../../lib/locked';

export async function getStaticPaths() {
  const projects = await getCollection('projects', ({ data }) => data.locked && !data.draft);
  return projects.filter((p) => isLockedReady(p.id)).map((p) => ({ params: { slug: p.id } }));
}

export const GET: APIRoute = async ({ params }) => Response.json(await encryptLocked(params.slug!));
