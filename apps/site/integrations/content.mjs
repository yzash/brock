import { readdirSync, readFileSync } from 'node:fs';

const folder = new URL('../src/content/products/', import.meta.url);

/** Every TODO in the product files, as [{ product, published, fields }]. */
export function outstanding() {
  return readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const product = JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
      const fields = [];
      const walk = (value, path) => {
        if (value === 'TODO') fields.push(path);
        else if (value && typeof value === 'object') {
          for (const [key, child] of Object.entries(value)) {
            const label =
              child?.parameter ?? (key === 'grades' || key === 'specs' ? '' : (child?.name ?? key));
            walk(child, [path, label].filter(Boolean).join(' / '));
          }
        }
      };
      walk(product, '');
      if (product.photos.length === 0) fields.push('photos');
      return { product: product.name, published: product.published, fields };
    })
    .filter(({ fields }) => fields.length > 0);
}

/** Reports outstanding content on every build and stops a production build that would publish a gap. */
export function contentCheck({ production }) {
  return {
    name: 'content-check',
    hooks: {
      'astro:build:start': ({ logger }) => {
        const gaps = outstanding();
        if (gaps.length > 0) {
          logger.warn(`${gaps.length} products still need content. Run "pnpm content" for the list.`);
        }
        const blocking = gaps.filter((gap) => gap.published);
        if (production && blocking.length > 0) {
          throw new Error(
            `Published products with missing content:\n${blocking
              .map(({ product, fields }) => `  ${product}: ${fields.join(', ')}`)
              .join('\n')}`,
          );
        }
      },
    },
  };
}
