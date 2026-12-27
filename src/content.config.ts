import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// A field left blank in the editor arrives as null or ''. Treat both as "not given" so a blank never breaks the site.
const blank = (v: unknown) => (v === null || v === '' ? undefined : v);
const text = z.preprocess(blank, z.coerce.string().optional());
const date = z.preprocess(blank, z.coerce.date().optional());
const list = <T extends z.ZodTypeAny>(item: T) => z.preprocess((v) => blank(v) ?? [], z.array(item));

const works = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/works' }),
  schema: z.object({
    title: z.coerce.string(),
    kind: z.enum(['installation', 'performance', 'exhibition-design']),
    hidden: z.preprocess((v) => blank(v) ?? false, z.boolean()),
    front: z.preprocess((v) => blank(v) ?? false, z.boolean()),
    event: text,
    start: z.coerce.date(),
    end: date,
    venue: text,
    city: text,
    medium: text,
    artists: list(z.coerce.string()),
    role: text,
    photos: list(z.object({ image: text, alt: text, credit: text })),
    videos: list(z.object({ url: text, label: text, link_only: z.preprocess((v) => blank(v) ?? false, z.boolean()) })),
    process: list(z.object({ name: text, text: text })),
    links: list(z.object({ label: text, url: text })),
  }),
});

const about = defineCollection({ loader: glob({ pattern: 'about.md', base: './src/content' }), schema: z.object({ name: z.string(), intro: text }) });

export const collections = { works, about };
