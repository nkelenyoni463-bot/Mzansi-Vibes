import { DRINK_CATEGORIES, isValidDrinkPrice } from "@/lib/drinks";
import type { DrinkCategory } from "@/lib/types";

export type VenueDrinkValues = {
  name: string;
  brand: string;
  package_size: string;
  category: DrinkCategory;
  volume_ml: number | null;
  description: string | null;
  image_url: string | null;
  price: number;
  availability: boolean;
};

export function validateVenueDrink(
  body: Record<string, unknown>,
  userId: string,
  clubId: string,
): VenueDrinkValues | null {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const brand = typeof body.brand === "string" ? body.brand.trim() : "";
  const packageSize = typeof body.package_size === "string" ? body.package_size.trim() : "";
  const category = body.category;
  const volume = body.volume_ml;
  const imageUrl = body.image_url;
  const imagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/drink-images/${userId}/${clubId}/`;

  if (
    !name || name.length > 120 ||
    brand.length > 100 ||
    !packageSize || packageSize.length > 80 ||
    typeof category !== "string" || !DRINK_CATEGORIES.includes(category as DrinkCategory) ||
    !isValidDrinkPrice(body.price) ||
    (volume !== null && volume !== undefined &&
      (typeof volume !== "number" || !Number.isInteger(volume) || volume < 1 || volume > 20000)) ||
    (imageUrl !== null && imageUrl !== undefined &&
      (typeof imageUrl !== "string" || !imageUrl.startsWith(imagePrefix)))
  ) return null;

  return {
    name,
    brand,
    package_size: packageSize,
    category: category as DrinkCategory,
    volume_ml: typeof volume === "number" ? volume : null,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 500) || null : null,
    image_url: typeof imageUrl === "string" ? imageUrl : null,
    price: body.price,
    availability: typeof body.availability === "boolean" ? body.availability : true,
  };
}

export function validateVenueDrinkImport(
  body: Record<string, unknown>,
  userId: string,
  clubId: string,
): { values: VenueDrinkValues } | { error: string } {
  const values = validateVenueDrink(body, userId, clubId);
  if (!values) {
    return { error: "Check the product name, category, package, price and volume." };
  }
  if (values.volume_ml === null && body.incomplete_approved !== true) {
    return { error: "Confirm the missing or unclear volume for this item before importing it." };
  }
  return { values };
}
