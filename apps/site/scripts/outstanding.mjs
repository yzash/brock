import { outstanding } from '../integrations/content.mjs';

const gaps = outstanding();
for (const { product, published, fields } of gaps) {
  console.log(`\n${product}${published ? ' (published)' : ''}`);
  for (const field of fields) console.log(`  - ${field}`);
}
console.log(`\n${gaps.length} products need content.`);
