// Typical values per 100 g, close to USDA FoodData Central figures (carbs are total carbohydrate; sodium in mg, cooked without added salt). Packs vary; edit any that differ.
export const STARTER_FOODS: readonly { name: string; proteinPer100g: number; kcalPer100g: number; carbsPer100g: number; fatPer100g: number; sodiumPer100g: number }[] = [
  { name: 'Egg, whole', proteinPer100g: 12.6, kcalPer100g: 143, carbsPer100g: 0.7, fatPer100g: 9.5, sodiumPer100g: 142 },
  { name: 'Egg white', proteinPer100g: 10.9, kcalPer100g: 52, carbsPer100g: 0.7, fatPer100g: 0.2, sodiumPer100g: 166 },
  { name: 'Chicken breast, cooked', proteinPer100g: 31, kcalPer100g: 165, carbsPer100g: 0, fatPer100g: 3.6, sodiumPer100g: 74 },
  { name: 'Chicken thigh, cooked', proteinPer100g: 25, kcalPer100g: 209, carbsPer100g: 0, fatPer100g: 10.9, sodiumPer100g: 95 },
  { name: 'Turkey breast, cooked', proteinPer100g: 29, kcalPer100g: 147, carbsPer100g: 0, fatPer100g: 2, sodiumPer100g: 99 },
  { name: 'Beef mince 85% lean, cooked', proteinPer100g: 26, kcalPer100g: 250, carbsPer100g: 0, fatPer100g: 15, sodiumPer100g: 82 },
  { name: 'Beef steak, lean, cooked', proteinPer100g: 29, kcalPer100g: 185, carbsPer100g: 0, fatPer100g: 7.5, sodiumPer100g: 56 },
  { name: 'Pork loin, cooked', proteinPer100g: 27, kcalPer100g: 196, carbsPer100g: 0, fatPer100g: 9, sodiumPer100g: 50 },
  { name: 'Salmon, cooked', proteinPer100g: 22, kcalPer100g: 206, carbsPer100g: 0, fatPer100g: 12, sodiumPer100g: 61 },
  { name: 'Tilapia, cooked', proteinPer100g: 26, kcalPer100g: 128, carbsPer100g: 0, fatPer100g: 2.7, sodiumPer100g: 56 },
  { name: 'Tuna, canned in water', proteinPer100g: 25, kcalPer100g: 116, carbsPer100g: 0, fatPer100g: 0.8, sodiumPer100g: 247 },
  { name: 'Sardines, canned in oil', proteinPer100g: 25, kcalPer100g: 208, carbsPer100g: 0, fatPer100g: 11.5, sodiumPer100g: 307 },
  { name: 'Prawns, cooked', proteinPer100g: 24, kcalPer100g: 99, carbsPer100g: 0.2, fatPer100g: 0.3, sodiumPer100g: 111 },
  { name: 'Greek yogurt, plain, low fat', proteinPer100g: 10, kcalPer100g: 73, carbsPer100g: 3.9, fatPer100g: 1.9, sodiumPer100g: 36 },
  { name: 'Milk, whole', proteinPer100g: 3.3, kcalPer100g: 61, carbsPer100g: 4.8, fatPer100g: 3.3, sodiumPer100g: 43 },
  { name: 'Milk, skimmed', proteinPer100g: 3.4, kcalPer100g: 34, carbsPer100g: 5, fatPer100g: 0.1, sodiumPer100g: 42 },
  { name: 'Cottage cheese, low fat', proteinPer100g: 11, kcalPer100g: 84, carbsPer100g: 4.3, fatPer100g: 2.3, sodiumPer100g: 330 },
  { name: 'Cheddar cheese', proteinPer100g: 25, kcalPer100g: 403, carbsPer100g: 1.3, fatPer100g: 33, sodiumPer100g: 653 },
  { name: 'Whey protein powder', proteinPer100g: 80, kcalPer100g: 380, carbsPer100g: 8, fatPer100g: 5, sodiumPer100g: 200 },
  { name: 'Tofu, firm', proteinPer100g: 17, kcalPer100g: 144, carbsPer100g: 2.8, fatPer100g: 8.7, sodiumPer100g: 14 },
  { name: 'Lentils, cooked', proteinPer100g: 9, kcalPer100g: 116, carbsPer100g: 20, fatPer100g: 0.4, sodiumPer100g: 2 },
  { name: 'Chickpeas, cooked', proteinPer100g: 8.9, kcalPer100g: 164, carbsPer100g: 27, fatPer100g: 2.6, sodiumPer100g: 7 },
  { name: 'Black beans, cooked', proteinPer100g: 8.9, kcalPer100g: 132, carbsPer100g: 24, fatPer100g: 0.5, sodiumPer100g: 1 },
  { name: 'Kidney beans, cooked', proteinPer100g: 8.7, kcalPer100g: 127, carbsPer100g: 23, fatPer100g: 0.5, sodiumPer100g: 2 },
  { name: 'Edamame', proteinPer100g: 11, kcalPer100g: 121, carbsPer100g: 8.9, fatPer100g: 5.2, sodiumPer100g: 6 },
  { name: 'Peanuts', proteinPer100g: 26, kcalPer100g: 567, carbsPer100g: 16, fatPer100g: 49, sodiumPer100g: 18 },
  { name: 'Peanut butter', proteinPer100g: 22, kcalPer100g: 588, carbsPer100g: 20, fatPer100g: 50, sodiumPer100g: 426 },
  { name: 'Almonds', proteinPer100g: 21, kcalPer100g: 579, carbsPer100g: 22, fatPer100g: 50, sodiumPer100g: 1 },
  { name: 'Oats, dry', proteinPer100g: 13, kcalPer100g: 389, carbsPer100g: 66, fatPer100g: 6.9, sodiumPer100g: 6 },
  { name: 'Bread, wholemeal', proteinPer100g: 12, kcalPer100g: 247, carbsPer100g: 41, fatPer100g: 3.4, sodiumPer100g: 450 },
  { name: 'Rice, white, cooked', proteinPer100g: 2.7, kcalPer100g: 130, carbsPer100g: 28, fatPer100g: 0.3, sodiumPer100g: 1 },
  { name: 'Pasta, cooked', proteinPer100g: 5.8, kcalPer100g: 158, carbsPer100g: 31, fatPer100g: 0.9, sodiumPer100g: 1 },
  { name: 'Quinoa, cooked', proteinPer100g: 4.4, kcalPer100g: 120, carbsPer100g: 21, fatPer100g: 1.9, sodiumPer100g: 7 },
  { name: 'Potato, boiled', proteinPer100g: 1.9, kcalPer100g: 87, carbsPer100g: 20, fatPer100g: 0.1, sodiumPer100g: 5 },
];

/** Fixed IDs, so two phones seeding at once write the same documents instead of duplicates. */
export function starterFoodId(name: string): string {
  return `seed-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}
