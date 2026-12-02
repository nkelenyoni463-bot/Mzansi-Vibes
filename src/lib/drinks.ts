import type { DrinkCategory } from "@/lib/types";

export const DRINK_CATEGORIES: DrinkCategory[] = [
  "Beer",
  "Cider",
  "Ready-to-drink beverages",
  "Whisky",
  "Cognac",
  "Brandy",
  "Vodka",
  "Gin",
  "Rum",
  "Champagne",
  "Wine",
  "Soft Drinks and Mixers",
  "Non-alcoholic beverages",
];

export function isValidDrinkPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1_000_000;
}

export function isValidDrinkImage(file: File): boolean {
  return file.size > 0 && file.size <= 5 * 1024 * 1024 &&
    ["image/jpeg", "image/png", "image/webp"].includes(file.type);
}
