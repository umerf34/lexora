export const topics = [
  [
    'Everyday English',
    'coffee',
    'home house city water coffee dinner street morning family friend meal food kitchen simple comfortable daily clean common habit routine necessary convenient bright familiar ordinary available easy choice useful welcome garden prepare help share enough quiet',
  ],
  [
    'Professional English',
    'briefcase-business',
    'project objective productive deadline colleague efficient agenda meeting agreement strategy negotiate feedback leadership report contract manager proposal decision customer office business professional career colleague collaborate communication review income investment finance budget partner credit policy employee',
  ],
  [
    'Academic vocabulary',
    'graduation-cap',
    'research theory method analysis evidence hypothesis conclusion context concept argument objective study evaluate illustrate procedure abstract significant relevant structure source data variable assess implication derive demonstrate interpret principle academic research credible linguistic',
  ],
  [
    'Communication',
    'messages-square',
    'candid eloquent lucid articulate clear speak talk listen express explain persuasive describe discuss clarify address dialogue statement question respond argue advice advise communicate conversation announce persuade acknowledge voice tone honest opinion language precise ambiguous',
  ],
  [
    'Emotions & personality',
    'smile',
    'serene resilient diligent meticulous generous kind brave curious cheerful confident anxious patient calm thoughtful optimistic cautious honest proud shy loyal sincere sensitive friendly gentle brave happy afraid anger fear delight affection joy sadness emotional eager compassionate',
  ],
  [
    'Travel & lifestyle',
    'plane',
    'travel journey hotel train city flight airport tour destination station ticket road map adventure trip luggage passenger tourist guide explore visit beach mountain country foreign village coast walk route local weather transport accommodation restaurant',
  ],
  [
    'Literature',
    'feather',
    'luminous ephemeral vivid eloquence metaphor plot character narrative poem poetry poet novel author fiction reader descriptive dramatic tragedy comedy literary prose dialogue story chapter imagery style theme page writer irony romantic symbolic dramatic scene',
  ],
  ['Advanced vocabulary', 'sparkles', 'advanced'],
  ['Idioms & phrases', 'message-circle', 'idiom'],
  ['Phrasal verbs', 'layers', 'phrasal'],
  ['Synonyms & antonyms', 'repeat-2', 'syn ant'],
  ['Commonly confused words', 'split', 'confused'],
  ['Banking & finance', 'landmark', 'bank'],
  ['Root words', 'brain', 'root'],
  ['Prefixes & suffixes', 'text', 'affix'],
  ['Words that sound alike', 'ear', 'sound'],
  ['Foreign expressions', 'languages', 'foreign'],
  ['Spelling', 'spell-check', 'spell'],
  ['Collocations', 'link', 'coll'],
  ['In context', 'book-open-text', 'context'],
  ['One word for it', 'whole-word', 'one'],
  ['Guided words', 'lightbulb', 'core'],
  ['Reading room', 'newspaper', 'editorial'],
];
export const levels = ['All difficulties', 'Easy', 'Intermediate', 'Advanced'];
export function catalog(data) {
  const map = new Map();
  for (const o of data) {
    if (
      !o ||
      !['w', 'p', 'g', 'a', 'r', 's', 'f', 'm', 'h', 'u', 'i'].every(
        (k) => typeof o[k] === 'string',
      ) ||
      ![o.w, o.p, o.g].every((x) => x.trim()) ||
      ![1, 2, 3].includes(o.d) ||
      ![o.e, o.c].every(
        (ar) => Array.isArray(ar) && ar.every((v) => typeof v === 'string'),
      )
    )
      throw Error('Invalid record');
    o.id = '#' + o.w;
    if (map.has(o.w)) throw Error('Duplicate ' + o.w);
    map.set(o.w, o);
    o.search = [o.w, o.g, o.s, o.a, o.r, o.f, o.h, o.u].join(' ').toLowerCase();
  }
  const sets = topics.map(([, , list], i) => {
    const keys = list.split(' ');
    if (i < 7) return [...new Set(keys.map((w) => map.get(w)).filter(Boolean))];
    return data.filter((o) => keys.some((k) => o.c.includes(k)));
  });
  return { map, sets };
}
export function search(items, q) {
  q = q.toLowerCase().trim();
  if (!q) return items.slice();
  let groups = [[], [], [], []];
  for (const o of items)
    if (o.search.includes(q))
      groups[
        o.w === q ? 0 : o.w.startsWith(q) ? 1 : o.w.includes(q) ? 2 : 3
      ].push(o);
  return groups.flat();
}
// Yield between batches so interaction and painting can proceed during initial indexing.
export async function indexAsync(data) {
  const map = new Map(),
    sets = topics.map(() => []);
  for (let i = 0; i < data.length; i += 700) {
    await new Promise((r) => setTimeout(r, 0));
    const part = catalog(data.slice(i, i + 700));
    for (const [w, o] of part.map) {
      if (map.has(w)) throw Error('Duplicate ' + w);
      map.set(w, o);
    }
    part.sets.forEach((s, k) => sets[k].push(...s));
  }
  for (let i = 0; i < 7; i++)
    sets[i] = [
      ...new Set(
        topics[i][2]
          .split(' ')
          .map((w) => map.get(w))
          .filter(Boolean),
      ),
    ];
  return { map, sets };
}
