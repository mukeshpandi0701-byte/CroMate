// Label, unit, USDA nutrient id (only compatible units and equivalents).
export const definitions = {
  energy: ["Energy", "kcal", 1008],
  protein: ["Protein", "g", 1003],
  carbs: ["Carbohydrates", "g", 1005],
  fat: ["Fat", "g", 1004],
  fibre: ["Fibre", "g", 1079],
  sugar: ["Total sugars", "g", 2000],
  added: ["Added sugars", "g", 1235],
  sat: ["Saturated fat", "g", 1258],
  mono: ["Monounsaturated fat", "g", 1292],
  poly: ["Polyunsaturated fat", "g", 1293],
  trans: ["Trans fat", "g", 1257],
  cholesterol: ["Cholesterol", "mg", 1253],
  a: ["Vitamin A · RAE", "µg", 1106],
  b1: ["B1 · Thiamine", "mg", 1165],
  b2: ["B2 · Riboflavin", "mg", 1166],
  b3: ["B3 · Niacin equivalents", "mg", 1169],
  b5: ["B5 · Pantothenic acid", "mg", 1170],
  b6: ["Vitamin B6", "mg", 1175],
  b7: ["B7 · Biotin", "µg", 1176],
  b9: ["B9 · Folate DFE", "µg", 1190],
  b12: ["Vitamin B12", "µg", 1178],
  c: ["Vitamin C", "mg", 1162],
  d: ["Vitamin D", "µg", 1114],
  e: ["Vitamin E · α-tocopherol", "mg", 1109],
  k: ["Vitamin K · K1", "µg", 1185],
  calcium: ["Calcium", "mg", 1087],
  iron: ["Iron", "mg", 1089],
  magnesium: ["Magnesium", "mg", 1090],
  zinc: ["Zinc", "mg", 1095],
  potassium: ["Potassium", "mg", 1092],
  sodium: ["Sodium", "mg", 1093],
  phosphorus: ["Phosphorus", "mg", 1091],
  copper: ["Copper", "mg", 1098],
  manganese: ["Manganese", "mg", 1101],
  selenium: ["Selenium", "µg", 1103],
  iodine: ["Iodine", "µg", 1100],
  chromium: ["Chromium", "µg", 1096],
  molybdenum: ["Molybdenum", "µg", 1102],
  chloride: ["Chloride", "mg", 1088],
  fluoride: ["Fluoride", "mg", 1099],
  choline: ["Choline", "mg", 1180],
} as const;
export type Key = keyof typeof definitions;
export const keys = Object.keys(definitions) as Key[];
export const macros = keys.slice(0, 12),
  micros = keys.slice(12);
export type Values = Partial<Record<Key, number | null>>;
export function values(fn: (k: Key) => number | null): Values {
  return Object.fromEntries(keys.map((k) => [k, fn(k)]));
}
export function usda(get: (id: number) => number | undefined) {
  return values((k) => {
    const v = get(definitions[k][2]);
    return v == null ? null : k === "fluoride" ? v / 1000 : v;
  });
}
// Health Canada DRI tables. Upper bounds here apply to total dietary intake only.
export function references(age: number, male: boolean) {
  if (!Number.isInteger(age) || age < 18 || age > 110)
    throw Error("Adult age required");
  const teen = age === 18,
    older = age > 50,
    senior = age > 70;
  const intake: Values = {
    fibre: male ? (older ? 30 : 38) : teen ? 26 : older ? 21 : 25,
    a: male ? 900 : 700,
    b1: male ? 1.2 : teen ? 1 : 1.1,
    b2: male ? 1.3 : teen ? 1 : 1.1,
    b3: male ? 16 : 14,
    b5: 5,
    b6: older ? (male ? 1.7 : 1.5) : !male && teen ? 1.2 : 1.3,
    b7: teen ? 25 : 30,
    b9: 400,
    b12: 2.4,
    c: male ? (teen ? 75 : 90) : teen ? 65 : 75,
    d: senior ? 20 : 15,
    e: 15,
    k: teen ? 75 : male ? 120 : 90,
    calcium: teen ? 1300 : senior || (!male && older) ? 1200 : 1000,
    iron: male ? (teen ? 11 : 8) : teen ? 15 : older ? 8 : 18,
    magnesium: male
      ? teen
        ? 410
        : age <= 30
          ? 400
          : 420
      : teen
        ? 360
        : age <= 30
          ? 310
          : 320,
    zinc: male ? 11 : teen ? 9 : 8,
    potassium: male ? (teen ? 3000 : 3400) : teen ? 2300 : 2600,
    sodium: 1500,
    phosphorus: teen ? 1250 : 700,
    copper: teen ? 0.89 : 0.9,
    manganese: male ? (teen ? 2.2 : 2.3) : teen ? 1.6 : 1.8,
    selenium: 55,
    iodine: 150,
    chromium: male ? (older ? 30 : 35) : teen ? 24 : older ? 20 : 25,
    molybdenum: teen ? 43 : 45,
    chloride: senior ? 1800 : older ? 2000 : 2300,
    fluoride: teen || !male ? 3 : 4,
    choline: male ? 550 : teen ? 400 : 425,
  };
  const upper: Values = {
    c: teen ? 1800 : 2000,
    d: 100,
    b6: teen ? 80 : 100,
    calcium: teen ? 3000 : older ? 2000 : 2500,
    iron: 45,
    zinc: teen ? 34 : 40,
    phosphorus: senior ? 3000 : 4000,
    copper: teen ? 8 : 10,
    manganese: teen ? 9 : 11,
    selenium: 400,
    iodine: teen ? 900 : 1100,
    molybdenum: teen ? 1700 : 2000,
    chloride: 3600,
    fluoride: 10,
    choline: teen ? 3000 : 3500,
  };
  return { intake, upper };
}
export const kind = (k: Key) =>
  [
    "fibre",
    "b5",
    "b7",
    "k",
    "potassium",
    "sodium",
    "manganese",
    "chromium",
    "chloride",
    "fluoride",
    "choline",
  ].includes(k)
    ? "AI"
    : "RDA";
