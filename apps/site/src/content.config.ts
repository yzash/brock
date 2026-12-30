import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Write TODO for anything the company has not supplied yet. `pnpm content` lists every TODO.
 * A product with `published: true` and a TODO in it stops the production build, so an empty
 * specification can never reach the live site.
 */
const text = z.string().trim().min(1);

export const TODO = 'TODO';

const products = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/products' }),
  schema: ({ image }) =>
    z.object({
      name: text,
      division: z.enum(['minerals', 'agriculture']),
      category: text,
      /** Which drawn texture stands in until there are photographs. */
      art: z.enum([
        'rock',
        'crystal',
        'powder',
        'grain',
        'seed',
        'fruit',
        'stalk',
        'slab',
        'fibre',
        'dairy',
      ]),
      order: z.number().int(),
      featured: z.boolean(),
      published: z.boolean(),
      summary: text.max(240),
      origins: z.array(text).min(1),
      grades: z
        .array(
          z.object({
            name: text,
            specs: z.array(z.object({ parameter: text, value: text, method: text })).min(1),
          }),
        )
        .min(1),
      packing: z.array(text).min(1),
      minimumOrder: text,
      loadingPorts: z.array(text).min(1),
      hsCode: text,
      photos: z.array(z.object({ src: image(), alt: text })),
      seo: z.object({ title: text.max(60), description: text.max(160) }).optional(),
    }),
});

export const collections = { products };
