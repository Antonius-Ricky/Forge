// Copies the anatomical body drawing from react-native-body-highlighter (MIT, Copyright (c) 2022 ELABBASSI Hicham)
// into Forge as plain path data, mapped onto Forge's muscle groups. The source files are read as text, never run.
// Source: https://github.com/HichamELBSI/react-native-body-highlighter
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/HichamELBSI/react-native-body-highlighter/HEAD';
const get = async (path) => {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`Could not download ${path}`);
  return response.text();
};

/** Body part name in the source drawing to Forge muscle; null parts are drawn but never shaded. */
const MAP = {
  chest: 'chest', obliques: 'abs', abs: 'abs', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms',
  deltoids: 'shoulders', trapezius: 'traps', 'lower-back': 'lowerBack', gluteal: 'glutes', quadriceps: 'quads',
  hamstring: 'hamstrings', adductors: 'adductors', calves: 'calves',
  neck: null, head: null, hair: null, hands: null, feet: null, ankles: null, knees: null, tibialis: null,
};
// The source draws lats and shoulder-blade muscles as one part; shapes 1 and 5 are the lats.
const UPPER_BACK_LATS = [1, 5];

function parts(source) {
  return source.split('slug: "').slice(1).map((chunk) => ({
    slug: chunk.slice(0, chunk.indexOf('"')),
    paths: [...chunk.matchAll(/"(M[^"]+)"/g)].map((match) => match[1]),
  }));
}

function shapes(source) {
  return parts(source).flatMap(({ slug, paths }) => {
    if (slug === 'upper-back') {
      return paths.map((d, i) => ({ muscle: UPPER_BACK_LATS.includes(i) ? 'lats' : 'upperBack', d }));
    }
    if (!(slug in MAP)) throw new Error(`Unknown body part: ${slug}`);
    return paths.map((d) => ({ muscle: MAP[slug], d }));
  });
}

const [front, back, wrapper, license] = await Promise.all([
  get('assets/bodyFront.ts'),
  get('assets/bodyBack.ts'),
  get('components/SvgMaleWrapper.tsx'),
  get('LICENSE'),
]);
const outlines = [...wrapper.matchAll(/d="(M[^"]+)"/g)].map((match) => match[1]);
if (outlines.length !== 2) throw new Error('Expected a front and a back outline');

const data = { front: shapes(front), back: shapes(back), outline: { front: outlines[0], back: outlines[1] } };
writeFileSync('src/lib/seed/bodyMap.json', `${JSON.stringify(data)}\n`);
writeFileSync('src/lib/seed/bodyMap.LICENSE.txt', `Body drawing from react-native-body-highlighter\nhttps://github.com/HichamELBSI/react-native-body-highlighter\n\n${license}`);
const count = (list) => list.filter((s) => s.muscle).length;
console.log(`Front ${data.front.length} shapes (${count(data.front)} muscles), back ${data.back.length} shapes (${count(data.back)} muscles)`);
