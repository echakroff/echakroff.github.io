import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
export { dates, month } from './dates';

export type Work = CollectionEntry<'works'>;
export const PREVIEW = import.meta.env.PUBLIC_PREVIEW === '1';

export const files = import.meta.glob<{ default: ImageMetadata }>('/src/uploads/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true });

/** Photos whose file really exists. A wrong file name is skipped with a warning instead of breaking the site. */
export function photos(w: Work) {
  return w.data.photos.flatMap((p) => {
    if (!p.image) return [];
    const key = Object.keys(files).find((k) => k.endsWith('/' + p.image!.replace(/^.*uploads\//, '').replace(/^\/+/, '')));
    if (!key) { console.warn(`[photos] ${w.id}: no jpg, png or webp called "${p.image}" in src/uploads`); return []; }
    return [{ src: files[key].default, alt: p.alt ?? '', credit: p.credit }];
  });
}

/** Player address for a usual YouTube link (with its start time) a Flickr video page, or an .mp4 in public/media. Other links stay plain links. */
export function player(url: string) {
  const id = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1];
  const start = Number(url.match(/[?&](?:t|start)=(\d+)/)?.[1] ?? 0);
  if (id) return { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&start=${start}`, from: 'youtube' };
  if (/^\/.+\.mp4$/i.test(url)) return { src: import.meta.env.BASE_URL.replace(/\/$/, '') + url, from: 'file' };
  const flickr = url.match(/flickr\.com\/photos\/[^/]+\/(\d+)/)?.[1];
  return flickr ? { src: `https://embedr.flickr.com/photos/${flickr}`, from: 'flickr' } : undefined;
}

export async function everything() {
  return (await getCollection('works')).sort((a, b) => +b.data.start - +a.data.start);
}
export const visible = async () => (await everything()).filter((w) => !w.data.hidden);

export const place = (w: Work) => [w.data.venue, w.data.city].filter(Boolean).join(', ');
