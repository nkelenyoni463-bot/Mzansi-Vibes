import { NextResponse } from "next/server";
import { confirmPayfastServer, verifySignature } from "@/lib/payfast";
import { createServiceClient } from "@/lib/supabase/server";
import { GRACE_DAYS } from "@/lib/constants";

export async function POST(request: Request) {
  const raw = await request.text();
  const params = new URLSearchParams(raw);
  const data: Record<string, string> = {};
  params.forEach((value, key) => {
    data[key] = value;
  });

  const passphrase = process.env.PAYFAST_PASSPHRASE;
  if (!verifySignature(data, passphrase)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const valid = await confirmPayfastServer(data);
  if (!valid) {
    return NextResponse.json({ error: "PayFast validation failed" }, { status: 400 });
  }

  const clubId = data.custom_str1 || data.m_payment_id;
  if (!clubId) return NextResponse.json({ error: "Missing club id" }, { status: 400 });

  const admin = createServiceClient();
  const paymentStatus =
    data.payment_status === "COMPLETE" ? "complete" : data.payment_status === "FAILED" ? "failed" : "pending";

  await admin.from("payments").upsert(
    {
      club_id: clubId,
      payfast_reference: data.pf_payment_id || `${clubId}-${Date.now()}`,
      amount: Number(data.amount_gross || data.amount || 200),
      status: paymentStatus,
      payment_date: new Date().toISOString(),
      raw_itn_data: data,
    },
    { onConflict: "payfast_reference" },
  );

  const nextBilling = new Date();
  nextBilling.setMonth(nextBilling.getMonth() + 1);
  const grace = new Date(nextBilling);
  grace.setDate(grace.getDate() + GRACE_DAYS);

  const { data: club } = await admin.from("clubs").select("email, company_name, grace_until").eq("id", clubId).maybeSingle();

  if (paymentStatus === "complete") {
    await admin
      .from("clubs")
      .update({ status: "active", grace_until: grace.toISOString().slice(0, 10) })
      .eq("id", clubId);
    const { data: existing } = await admin.from("subscriptions").select("id").eq("club_id", clubId).maybeSingle();
    const sub = {
      club_id: clubId,
      payfast_token: data.token || null,
      status: "active" as const,
      amount: 200,
      next_billing_date: nextBilling.toISOString().slice(0, 10),
    };
    if (existing) await admin.from("subscriptions").update(sub).eq("id", existing.id);
    else await admin.from("subscriptions").insert(sub);
    console.info(`[ZIYAWA email] to=${club?.email} subject=Payment received for ${club?.company_name}`);
  } else if (paymentStatus === "failed") {
    const stillInGrace = club?.grace_until && new Date(club.grace_until) > new Date();
    if (!stillInGrace) {
      await admin.from("clubs").update({ status: "canceled" }).eq("id", clubId);
    }
    await admin.from("subscriptions").update({ status: "lapsed" }).eq("club_id", clubId);
    console.info(`[ZIYAWA email] to=${club?.email} subject=Payment failed`);
  }

  return new NextResponse("OK", { status: 200 });
}
