import { NextResponse } from "next/server";
import { requireOwnerClub } from "@/lib/owner";
import {
  DrinkMenuExtractionError,
  extractDrinkMenu,
  validateDrinkMenuFile,
} from "@/lib/drink-menu-import";
import { MAX_DRINK_MENU_FILE_SIZE, MAX_DRINK_MENU_ITEMS } from "@/lib/drink-menu-types";
import { validateVenueDrinkImport, type VenueDrinkValues } from "@/lib/venue-drink-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  const { data: rateLimit, error: rateLimitError } = await ctx.supabase
    .rpc("consume_drink_menu_import_rate_limit");
  if (rateLimitError || !isRecord(rateLimit) || typeof rateLimit.allowed !== "boolean") {
    return NextResponse.json(
      { error: "Menu extraction is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed) {
    const retryAfter = typeof rateLimit.retry_after_seconds === "number"
      ? Math.max(1, Math.ceil(rateLimit.retry_after_seconds))
      : 600;
    return NextResponse.json(
      { error: "You’ve reached the menu extraction limit. Please wait a few minutes before trying again." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload a supported menu file." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a menu file to upload." }, { status: 400 });
  }
  if (file.size > MAX_DRINK_MENU_FILE_SIZE) {
    return NextResponse.json({ error: "Menu files must be smaller than 4 MB." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validationError = validateDrinkMenuFile(file, bytes);
  if (validationError) return NextResponse.json({ error: validationError }, { status: 400 });

  try {
    const menu = await extractDrinkMenu(file, bytes);
    return NextResponse.json(menu);
  } catch (error) {
    if (error instanceof DrinkMenuExtractionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(
      "Unexpected drinks menu extraction error:",
      error instanceof Error ? error.name : "unknown error",
    );
    return NextResponse.json(
      { error: "Could not extract this menu. Try again or add drinks manually." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const ctx = await requireOwnerClub();
  if (!ctx.ok) return ctx.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Review and submit valid menu items." }, { status: 400 });
  }
  if (!isRecord(body) || !Array.isArray(body.items)) {
    return NextResponse.json({ error: "Review and submit valid menu items." }, { status: 400 });
  }

  const items = body.items;
  if (body.confirm_duplicates !== undefined && typeof body.confirm_duplicates !== "boolean") {
    return NextResponse.json({ error: "Invalid duplicate confirmation." }, { status: 400 });
  }
  if (!items.length || items.length > MAX_DRINK_MENU_ITEMS) {
    return NextResponse.json(
      { error: `Select between 1 and ${MAX_DRINK_MENU_ITEMS} menu items to import.` },
      { status: 400 },
    );
  }

  const values: (VenueDrinkValues & { incomplete_approved: boolean })[] = [];
  for (const [index, item] of items.entries()) {
    if (!isRecord(item)) {
      return NextResponse.json({ error: `Menu item ${index + 1} is invalid.` }, { status: 400 });
    }
    const validation = validateVenueDrinkImport(item, ctx.userId, ctx.clubId);
    if ("error" in validation) {
      return NextResponse.json(
        { error: `Menu item ${index + 1}: ${validation.error}` },
        { status: 400 },
      );
    }
    values.push({
      ...validation.values,
      incomplete_approved: item.incomplete_approved === true,
    });
  }

  const { data, error } = await ctx.supabase.rpc("approve_drink_menu_import", {
    p_items: values,
    p_confirm_duplicates: body.confirm_duplicates === true,
  });
  if (error) {
    if (error.code === "42501") {
      return NextResponse.json({ error: "You are not authorized to import this venue menu." }, { status: 403 });
    }
    if (error.code === "22023") {
      return NextResponse.json({ error: "Some menu details need correction or confirmation before importing." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Menu approval is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  if (!isRecord(data) || typeof data.inserted !== "number" || !Array.isArray(data.duplicates)) {
    return NextResponse.json({ error: "The menu approval service returned an invalid response." }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    imported: data.inserted,
    duplicates: data.duplicates,
    requires_confirmation: data.requires_confirmation === true,
  });
}
