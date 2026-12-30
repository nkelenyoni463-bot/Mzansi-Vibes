import type { DrinkCategory } from "@/lib/types";

export const MAX_DRINK_MENU_FILE_SIZE = 4 * 1024 * 1024;
export const MAX_DRINK_MENU_ITEMS = 500;

export type ExtractedMenuDrink = {
  name: string;
  brand: string;
  category: DrinkCategory;
  package_size: string | null;
  volume_ml: number | null;
  price: number | null;
  description: string | null;
  warnings: string[];
};

export type ExtractedDrinkMenu = {
  items: ExtractedMenuDrink[];
  warnings: string[];
};
