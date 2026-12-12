// Typical protein per 100 g, close to USDA FoodData Central figures. Packs vary; edit any that differ.
export const STARTER_FOODS: readonly { name: string; proteinPer100g: number }[] = [
  { name: 'Egg, whole', proteinPer100g: 12.6 },
  { name: 'Egg white', proteinPer100g: 10.9 },
  { name: 'Chicken breast, cooked', proteinPer100g: 31 },
  { name: 'Chicken thigh, cooked', proteinPer100g: 25 },
  { name: 'Turkey breast, cooked', proteinPer100g: 29 },
  { name: 'Beef mince 85% lean, cooked', proteinPer100g: 26 },
  { name: 'Beef steak, lean, cooked', proteinPer100g: 29 },
  { name: 'Pork loin, cooked', proteinPer100g: 27 },
  { name: 'Salmon, cooked', proteinPer100g: 22 },
  { name: 'Tilapia, cooked', proteinPer100g: 26 },
  { name: 'Tuna, canned in water', proteinPer100g: 25 },
  { name: 'Sardines, canned in oil', proteinPer100g: 25 },
  { name: 'Prawns, cooked', proteinPer100g: 24 },
  { name: 'Greek yogurt, plain, low fat', proteinPer100g: 10 },
  { name: 'Milk, whole', proteinPer100g: 3.3 },
  { name: 'Milk, skimmed', proteinPer100g: 3.4 },
  { name: 'Cottage cheese, low fat', proteinPer100g: 11 },
  { name: 'Cheddar cheese', proteinPer100g: 25 },
  { name: 'Whey protein powder', proteinPer100g: 80 },
  { name: 'Tofu, firm', proteinPer100g: 17 },
  { name: 'Lentils, cooked', proteinPer100g: 9 },
  { name: 'Chickpeas, cooked', proteinPer100g: 8.9 },
  { name: 'Black beans, cooked', proteinPer100g: 8.9 },
  { name: 'Kidney beans, cooked', proteinPer100g: 8.7 },
  { name: 'Edamame', proteinPer100g: 11 },
  { name: 'Peanuts', proteinPer100g: 26 },
  { name: 'Peanut butter', proteinPer100g: 22 },
  { name: 'Almonds', proteinPer100g: 21 },
  { name: 'Oats, dry', proteinPer100g: 13 },
  { name: 'Bread, wholemeal', proteinPer100g: 12 },
  { name: 'Rice, white, cooked', proteinPer100g: 2.7 },
  { name: 'Pasta, cooked', proteinPer100g: 5.8 },
  { name: 'Quinoa, cooked', proteinPer100g: 4.4 },
  { name: 'Potato, boiled', proteinPer100g: 1.9 },
];

/** Fixed IDs, so two phones seeding at once write the same documents instead of duplicates. */
export function starterFoodId(name: string): string {
  return `seed-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}
