import type { APIRoute } from 'astro';
import { shared } from '../../../content/shared';

// Travels in the press kit ZIP next to the photos, where the website's captions are not seen.
export const GET: APIRoute = () => {
  const lines = shared.photos.filter((p) => p.credit).map((p) => `${p.file}: ${p.credit}`);
  return new Response(`HILLDALE, photo credits\n\n${lines.join('\n')}\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
};
