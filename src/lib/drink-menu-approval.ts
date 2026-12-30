export type DrinkMenuIdentity = {
  club_id: string;
  name: string;
  brand: string;
  package_size: string;
  volume_ml: number | null;
};

function normalized(value: string) {
  return value.trim().toLowerCase();
}

export function drinkMenuIdentityKey(drink: Omit<DrinkMenuIdentity, "club_id">) {
  return JSON.stringify([
    normalized(drink.brand),
    normalized(drink.name),
    normalized(drink.package_size),
    drink.volume_ml,
  ]);
}

export function sameDrinkMenuIdentity(left: DrinkMenuIdentity, right: DrinkMenuIdentity) {
  return left.club_id === right.club_id &&
    drinkMenuIdentityKey(left) === drinkMenuIdentityKey(right);
}
