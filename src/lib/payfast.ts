import { createHash } from "crypto";
import { getSiteUrl } from "./utils";
import { SUBSCRIPTION_AMOUNT } from "./constants";

const SANDBOX_HOST = "https://sandbox.payfast.co.za";
const LIVE_HOST = "https://www.payfast.co.za";

function isSandbox() {
  return process.env.PAYFAST_SANDBOX !== "false";
}

export function payfastHost() {
  return isSandbox() ? SANDBOX_HOST : LIVE_HOST;
}

const SIGNATURE_FIELD_ORDER = [
  "merchant_id",
  "merchant_key",
  "return_url",
  "cancel_url",
  "notify_url",
  "notify_method",
  "name_first",
  "name_last",
  "email_address",
  "cell_number",
  "m_payment_id",
  "amount",
  "item_name",
  "item_description",
  "custom_int1",
  "custom_int2",
  "custom_int3",
  "custom_int4",
  "custom_int5",
  "custom_str1",
  "custom_str2",
  "custom_str3",
  "custom_str4",
  "custom_str5",
  "email_confirmation",
  "confirmation_address",
  "currency",
  "payment_method",
  "subscription_type",
  "billing_date",
  "recurring_amount",
  "frequency",
  "cycles",
  "subscription_notify_email",
  "subscription_notify_webhook",
  "subscription_notify_buyer",
];

function payfastEncode(value: string) {
  return encodeURIComponent(value.trim())
    .replace(/%20/g, "+")
    .replace(/[!'()*~]/g, (char) =>
      `%${char.charCodeAt(0).toString(16).toUpperCase()}`
    );
}

function paramString(data: Record<string, string>) {
  return SIGNATURE_FIELD_ORDER
    .filter(
      (key) =>
        data[key] !== undefined &&
        data[key] !== null &&
        data[key].trim() !== ""
    )
    .map((key) => `${key}=${payfastEncode(data[key])}`)
    .join("&");
}

export function generateSignature(
  data: Record<string, string>,
  passphrase?: string
) {
  let pfParamString = paramString(data);
  if (passphrase?.trim()) {
    pfParamString += `${pfParamString ? "&" : ""}passphrase=${payfastEncode(
      passphrase
    )}`;
  }
  return createHash("md5").update(pfParamString).digest("hex");
}

export function verifySignature(data: Record<string, string>, passphrase?: string) {
  const received = data.signature;
  const clone = { ...data };
  delete clone.signature;
  return generateSignature(clone, passphrase) === received;
}

export function buildSubscriptionPayload(input: {
  clubId: string;
  ownerEmail: string;
  firstName: string;
  lastName: string;
  companyName: string;
}) {
  const merchantId = process.env.PAYFAST_MERCHANT_ID;
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY;
  const passphrase = process.env.PAYFAST_PASSPHRASE;
  if (!merchantId || !merchantKey) {
    throw new Error("PayFast merchant credentials are not configured");
  }

  const site = getSiteUrl();
  const data: Record<string, string> = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: `${site}/subscribe/return?club=${input.clubId}`,
    cancel_url: `${site}/subscribe/cancel?club=${input.clubId}`,
    notify_url: `${site}/api/payfast/notify`,
    name_first: input.firstName,
    name_last: input.lastName,
    email_address: input.ownerEmail,
    m_payment_id: input.clubId,
    amount: SUBSCRIPTION_AMOUNT.toFixed(2),
    item_name: `ZIYAWA Club Subscription — ${input.companyName}`,
    item_description: "Monthly listing subscription (R200)",
    subscription_type: "1",
    billing_date: new Date().toISOString().slice(0, 10),
    recurring_amount: SUBSCRIPTION_AMOUNT.toFixed(2),
    frequency: "3",
    cycles: "0",
    custom_str1: input.clubId,
  };

  data.signature = generateSignature(data, passphrase);
  return { action: `${payfastHost()}/eng/process`, data };
}

export async function confirmPayfastServer(payload: Record<string, string>) {
  const body = new URLSearchParams(payload).toString();
  const res = await fetch(`${payfastHost()}/eng/query/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const text = (await res.text()).trim();
  return text === "VALID";
}
