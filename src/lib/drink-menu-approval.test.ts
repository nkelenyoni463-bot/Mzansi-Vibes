import { describe, expect, it } from "vitest";
import { sameDrinkMenuIdentity } from "./drink-menu-approval";
import { validateVenueDrinkImport } from "./venue-drink-validation";

const item = {
  club_id: "club-1",
  name: "Corona",
  brand: "Corona",
  package_size: "Bottle",
  volume_ml: 330,
};

describe("drink menu duplicate identity", () => {
  it("matches case- and whitespace-insensitive identity fields within a venue", () => {
    expect(sameDrinkMenuIdentity(item, {
      ...item,
      name: " corona ",
      brand: "CORONA",
      package_size: " bottle ",
    })).toBe(true);
  });

  it("does not match another venue, package, or volume", () => {
    expect(sameDrinkMenuIdentity(item, { ...item, club_id: "club-2" })).toBe(false);
    expect(sameDrinkMenuIdentity(item, { ...item, package_size: "Can" })).toBe(false);
    expect(sameDrinkMenuIdentity(item, { ...item, volume_ml: 440 })).toBe(false);
  });
});

describe("venue drink import validation", () => {
  const validItem = {
    name: "Corona",
    brand: "Corona",
    category: "Beer",
    package_size: "Bottle",
    volume_ml: null,
    price: 42,
    description: null,
    availability: true,
  };

  it("requires explicit owner acknowledgement when volume is missing", () => {
    expect(validateVenueDrinkImport(validItem, "owner-1", "club-1")).toEqual({
      error: "Confirm the missing or unclear volume for this item before importing it.",
    });
    expect(validateVenueDrinkImport(
      { ...validItem, incomplete_approved: true },
      "owner-1",
      "club-1",
    )).toMatchObject({ values: { volume_ml: null, price: 42 } });
  });

  it("requires a real positive price rather than approving a missing price", () => {
    expect(validateVenueDrinkImport(
      { ...validItem, price: null, incomplete_approved: true },
      "owner-1",
      "club-1",
    )).toEqual({ error: "Check the product name, category, package, price and volume." });
  });

  it("does not require an incomplete-data acknowledgement when a volume is present", () => {
    expect(validateVenueDrinkImport(
      { ...validItem, volume_ml: 330 },
      "owner-1",
      "club-1",
    )).toMatchObject({ values: { volume_ml: 330, price: 42 } });
  });
});
