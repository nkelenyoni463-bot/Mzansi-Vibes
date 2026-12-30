import type { DrinkCategory } from "@/lib/types";

export const DRINK_CATEGORIES: DrinkCategory[] = [
  "Beer",
  "Cider",
  "Wine",
  "Champagne and sparkling wine",
  "Whisky",
  "Vodka",
  "Gin",
  "Rum",
  "Brandy",
  "Tequila",
  "Other spirits",
  "Cocktails",
  "Shooters",
  "Soft drinks",
  "Water",
  "Energy drinks",
  "Juices",
  "Mixers",
  "Non-alcoholic drinks",
  "Other",
  "Ready-to-drink beverages",
  "Cognac",
  "Champagne",
  "Soft Drinks and Mixers",
  "Non-alcoholic beverages",
];

export const DRINK_IMPORT_CATEGORIES = [
  "Beer",
  "Cider",
  "Wine",
  "Champagne and sparkling wine",
  "Whisky",
  "Vodka",
  "Gin",
  "Rum",
  "Brandy",
  "Tequila",
  "Other spirits",
  "Cocktails",
  "Shooters",
  "Soft drinks",
  "Water",
  "Energy drinks",
  "Juices",
  "Mixers",
  "Non-alcoholic drinks",
  "Other",
] as const satisfies readonly DrinkCategory[];

export function isValidDrinkPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1_000_000;
}

export function isValidDrinkImage(file: File): boolean {
  return file.size > 0 && file.size <= 5 * 1024 * 1024 &&
    ["image/jpeg", "image/png", "image/webp"].includes(file.type);
}
