import type { Food } from "./model";

export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
export function providerQuery(s: string) {
  const aliases: Record<string, string> = {
    ராகி: "finger millet",
    கேழ்வரகு: "finger millet",
    kezhvaragu: "finger millet",
    ragi: "finger millet",
    பனீர்: "paneer",
    panneer: "paneer",
    தயிர்: "plain yogurt",
    thayir: "plain yogurt",
  };
  return Object.hasOwn(aliases, normalize(s))
    ? aliases[normalize(s)]
    : s.trim();
}
function similar(a: string, b: string) {
  // Avoid confusing distinct short food names such as idli and imli.
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.length > b.length
      ? a.slice(i + 1) === b.slice(i)
      : a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}
export function matchScore(text: string, query: string) {
  const words = normalize(text).split(" ");
  let score = 0;
  for (const q of normalize(query).split(" ")) {
    if (words.includes(q)) score += 4;
    else if (words.some((w) => w.startsWith(q))) score += 3;
    else if (words.some((w) => similar(q, w))) score += 1;
    else return 0;
  }
  return score;
}
export function uniqueFoods(foods: Food[]) {
  const seen = new Set<string>();
  return foods.filter((f) => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
}
export function searchFoods(foods: Food[], q: string) {
  const list = uniqueFoods(foods);
  if (!q.trim()) return list;
  return list
    .map((food) => ({
      food,
      score:
        matchScore(
          [food.name, food.aliases, food.state, food.category].join(" "),
          q,
        ) + (normalize(food.name) === normalize(q) ? 5 : 0),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.food);
}
export type Template = { name: string; aliases: string; ids: number[] };
// Suggested ingredient lists only. Each ingredient needs an actual weight.
export const templates: Template[] = [
  {
    name: "Idli",
    aliases: "idly itli இட்லி",
    ids: [169756, 174259, 171324, 173468],
  },
  {
    name: "Dosa",
    aliases: "dosai thosai தோசை",
    ids: [169756, 174259, 171324, 171016, 173468],
  },
  {
    name: "Rava dosa",
    aliases: "ravai dosai ரவா தோசை",
    ids: [168933, 169714, 169761, 170000, 170923, 171016, 173468],
  },
  {
    name: "Chapati",
    aliases: "chapathi chappathi roti சப்பாத்தி",
    ids: [168893, 173468, 171410],
  },
  {
    name: "Parotta",
    aliases: "parota barotta பரோட்டா",
    ids: [169761, 173468, 171410],
  },
  {
    name: "Ven pongal",
    aliases: "venpongal பொங்கல் வெண்பொங்கல்",
    ids: [169756, 174256, 173412, 170923, 169231, 170162, 173468],
  },
  {
    name: "Rava upma",
    aliases: "upma uppuma uppumavu உப்புமா",
    ids: [168933, 170000, 170497, 171410, 173468],
  },
  {
    name: "Sambar",
    aliases: "sambhar sambaar சாம்பார்",
    ids: [172436, 170483, 170457, 167763, 170000, 172231, 171016, 173468],
  },
  {
    name: "Rasam",
    aliases: "rasam ரசம்",
    ids: [170457, 167763, 169230, 170923, 169997, 173468],
  },
  {
    name: "Coconut chutney",
    aliases: "thengai chatni தேங்காய் சட்னி",
    ids: [170169, 170497, 169231, 173468],
  },
  {
    name: "Tomato chutney",
    aliases: "thakkali chatni தக்காளி சட்னி",
    ids: [170457, 170000, 169230, 171016, 173468],
  },
  {
    name: "Curd rice",
    aliases: "thayir sadam thayir sadham தயிர் சாதம் தயிர்சாதம்",
    ids: [169757, 171284, 169231, 173468],
  },
  {
    name: "Lemon rice",
    aliases: "elumichai sadam எலுமிச்சை சாதம்",
    ids: [169757, 167746, 172430, 172231, 171410, 173468],
  },
  {
    name: "Dal",
    aliases: "dhal paruppu பருப்பு",
    ids: [172436, 172231, 170457, 170923, 173468],
  },
  {
    name: "Chana sundal",
    aliases: "kondakadalai சுண்டல்",
    ids: [173757, 170169, 170497, 171412, 173468],
  },
];
export function templateParts(t: Template, foods: Food[]) {
  return t.ids.flatMap((id) => {
    const food = foods.find(
      (f) =>
        f.id === "sr-" + id &&
        f.external === String(id) &&
        f.source === "USDA SR Legacy",
    );
    return food ? [{ food, grams: 0 }] : [];
  });
}
