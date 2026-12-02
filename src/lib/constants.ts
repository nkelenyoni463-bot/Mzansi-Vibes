export const SA_PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "Northern Cape",
  "North West",
  "Western Cape",
] as const;

export type SaProvince = (typeof SA_PROVINCES)[number];

export const SUBSCRIPTION_AMOUNT = 200;
export const GRACE_DAYS = 5;
export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const WEEKDAY_LABELS: Record<(typeof WEEKDAYS)[number], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export type WorkingHours = Record<(typeof WEEKDAYS)[number], string>;

export const DEFAULT_HOURS: WorkingHours = {
  mon: "Closed",
  tue: "Closed",
  wed: "18:00-02:00",
  thu: "18:00-02:00",
  fri: "18:00-04:00",
  sat: "18:00-04:00",
  sun: "16:00-00:00",
};
