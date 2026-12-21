import fs from 'node:fs';
import { catalog } from './catalog.js';
const data = JSON.parse(fs.readFileSync('data.json')),
  { sets } = catalog(data);
const highlights = [
  'luminous',
  'vivid',
  'ephemeral',
  'candid',
  'resilient',
  'serene',
  'diligent',
  'lucid',
  'meticulous',
  'eloquent',
  'radiant',
  'prudent',
  'break the ice',
  'call off',
  'vibrant',
  'tranquil',
  'ambiguous',
  'whimsical',
  'alleviate',
  'durable',
  'mitigate',
];
const seed = data.filter((o) => highlights.includes(o.w));
if (!highlights.every((w) => seed.some((o) => o.w === w)))
  throw Error('Missing daily word');
fs.writeFileSync(
  'seed.js',
  '// Generated from data.json by seed.mjs\nexport const highlights=' +
    JSON.stringify(highlights) +
    ',seed=' +
    JSON.stringify(seed) +
    ',picks=' +
    JSON.stringify(sets.slice(0, 7).map((s) => s.map((o) => o.w))) +
    ';\n',
);
