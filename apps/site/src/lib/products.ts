import { type CollectionEntry, getCollection } from 'astro:content';
import { SITE_ENV } from 'astro:env/server';

export type Product = CollectionEntry<'products'>;
export type Division = Product['data']['division'];

export const isProduction = SITE_ENV === 'production';

export const divisions = {
  minerals: {
    name: 'Minerals and Energy',
    path: '/minerals-and-energy/',
    summary: 'Coal, ores, clays and industrial minerals, moved in bulk and in containers.',
    tint: 'bg-ember-tint',
    deep: 'text-ember-deep',
    accent: 'text-ember',
    fill: 'fill-ember',
  },
  agriculture: {
    name: 'Agriculture',
    path: '/agriculture/',
    summary: 'Fresh produce, grains, spices, oilseeds, cotton and dairy from Indian farms.',
    tint: 'bg-leaf-tint',
    deep: 'text-leaf-deep',
    accent: 'text-leaf',
    fill: 'fill-leaf',
  },
} as const satisfies Record<Division, unknown>;

export async function getProducts(division?: Division): Promise<Product[]> {
  const all = await getCollection('products', ({ data }) => !division || data.division === division);
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** On the live site only published products have a page. Previews show everything. */
export const hasPage = (product: Product) => !isProduction || product.data.published;

export const isTodo = (value: string) => value === 'TODO';
