"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileText, ImagePlus, Plus, Trash2, Upload, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DRINK_CATEGORIES, isValidDrinkPrice } from "@/lib/drinks";
import { drinkMenuIdentityKey } from "@/lib/drink-menu-approval";
import { MAX_DRINK_MENU_FILE_SIZE, MAX_DRINK_MENU_ITEMS } from "@/lib/drink-menu-types";
import { formatRand } from "@/lib/utils";
import type { DrinkCategory, VenueDrink } from "@/lib/types";
import type { ExtractedDrinkMenu, ExtractedMenuDrink } from "@/lib/drink-menu-types";

const blank = {
  brand: "",
  name: "",
  category: "Beer" as DrinkCategory,
  package_size: "Bottle",
  volume_ml: "",
  description: "",
  image_url: "",
  price: "",
  availability: true,
};

type ReviewItem = ExtractedMenuDrink & {
  reviewId: string;
  selected: boolean;
  incompleteApproved: boolean;
};

type DuplicatePrompt = {
  reviewIds: string[];
  count: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isExtractedMenuDrink(value: unknown): value is ExtractedMenuDrink {
  if (!isRecord(value)) return false;
  return typeof value.name === "string" &&
    typeof value.brand === "string" &&
    typeof value.category === "string" &&
    DRINK_CATEGORIES.some((category) => category === value.category) &&
    (typeof value.package_size === "string" || value.package_size === null) &&
    (typeof value.volume_ml === "number" || value.volume_ml === null) &&
    (typeof value.price === "number" || value.price === null) &&
    (typeof value.description === "string" || value.description === null) &&
    Array.isArray(value.warnings) &&
    value.warnings.every((warning) => typeof warning === "string");
}

function isExtractedDrinkMenu(value: unknown): value is ExtractedDrinkMenu {
  return isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isExtractedMenuDrink) &&
    Array.isArray(value.warnings) &&
    value.warnings.every((warning) => typeof warning === "string");
}

function drinkIdentity(drink: Pick<ExtractedMenuDrink, "brand" | "name" | "package_size" | "volume_ml">) {
  return drinkMenuIdentityKey({
    brand: drink.brand,
    name: drink.name,
    package_size: drink.package_size ?? "",
    volume_ml: drink.volume_ml,
  });
}

function uploadMenuForExtraction(
  file: File,
  onProgress: (progress: number) => void,
  onProcessing: () => void,
) {
  return new Promise<ExtractedDrinkMenu>((resolve, reject) => {
    const form = new FormData();
    form.set("file", file);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/owner/drinks/import");
    request.timeout = 70_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.upload.onload = onProcessing;
    request.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        reject(new Error("The server returned an unreadable response. Please try again."));
        return;
      }

      if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
        reject(new Error("The server returned an invalid response. Please try again."));
        return;
      }
      const result = payload as Record<string, unknown>;
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(typeof result.error === "string" ? result.error : "Could not process this menu."));
        return;
      }
      if (!isExtractedDrinkMenu(result)) {
        reject(new Error("The server did not return extracted menu items."));
        return;
      }
      resolve(result);
    };
    request.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    request.ontimeout = () => reject(new Error("Menu processing took too long. Try a smaller file."));
    request.send(form);
  });
}

export function ManageVenueDrinks({ initialDrinks }: { initialDrinks: VenueDrink[] }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [drinks, setDrinks] = useState(initialDrinks);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importStage, setImportStage] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [importMessage, setImportMessage] = useState("");
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [approving, setApproving] = useState(false);
  const [reviewFileName, setReviewFileName] = useState("");
  const [duplicatePrompt, setDuplicatePrompt] = useState<DuplicatePrompt | null>(null);

  useEffect(() => setDrinks(initialDrinks), [initialDrinks]);

  const savedIdentities = useMemo(
    () => new Set(drinks.map(drinkIdentity)),
    [drinks],
  );
  const reviewIdentityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of reviewItems) {
      const identity = drinkIdentity(item);
      counts.set(identity, (counts.get(identity) ?? 0) + 1);
    }
    return counts;
  }, [reviewItems]);
  const reviewGroups = DRINK_CATEGORIES
    .map((category) => ({
      category,
      items: reviewItems.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length > 0);
  const savedGroups = DRINK_CATEGORIES
    .map((category) => ({
      category,
      items: drinks.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length > 0);
  const selectedCount = reviewItems.filter((item) => item.selected).length;

  function edit(drink: VenueDrink) {
    setEditingId(drink.id);
    setImageFile(null);
    setForm({
      brand: drink.brand,
      name: drink.name,
      category: drink.category,
      package_size: drink.package_size,
      volume_ml: drink.volume_ml?.toString() ?? "",
      description: drink.description ?? "",
      image_url: drink.image_url ?? "",
      price: Number(drink.price).toFixed(2),
      availability: drink.availability,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const price = Number(form.price);
    const volume = form.volume_ml ? Number(form.volume_ml) : null;
    if (!isValidDrinkPrice(price) || (volume !== null && (!Number.isInteger(volume) || volume < 1 || volume > 20000))) {
      setMessage("Enter a positive price and a valid package volume.");
      return;
    }

    setBusy(true);
    try {
      let imageUrl = form.image_url || null;
      if (imageFile) {
        const upload = new FormData();
        upload.set("file", imageFile);
        const imageResponse = await fetch("/api/owner/drinks/image", { method: "POST", body: upload });
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok) throw new Error(imageResult.error || "Image upload failed.");
        imageUrl = imageResult.url;
      }

      const response = await fetch("/api/owner/drinks", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          volume_ml: volume,
          image_url: imageUrl,
          price,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save drink.");
      setMessage(editingId ? "Drink updated." : "Drink added to your menu.");
      setForm(blank);
      setEditingId(null);
      setImageFile(null);
      router.refresh();
      if (editingId) {
        setDrinks((current) => current.map((drink) => drink.id === editingId
          ? { ...drink, ...form, volume_ml: volume, image_url: imageUrl, price, updated_at: new Date().toISOString() }
          : drink));
      }
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "Could not save drink.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(drink: VenueDrink) {
    if (!confirm(`Remove ${drink.brand} ${drink.name} from your drinks menu?`)) return;
    const response = await fetch("/api/owner/drinks", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: drink.id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || "Could not remove drink.");
      return;
    }
    setDrinks((current) => current.filter((item) => item.id !== drink.id));
    setMessage("Drink removed.");
    router.refresh();
  }

  async function toggleAvailability(drink: VenueDrink) {
    const response = await fetch("/api/owner/drinks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: drink.id,
        brand: drink.brand,
        name: drink.name,
        category: drink.category,
        package_size: drink.package_size,
        volume_ml: drink.volume_ml,
        description: drink.description,
        image_url: drink.image_url,
        price: Number(drink.price),
        availability: !drink.availability,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || "Could not update availability.");
      return;
    }
    setDrinks((current) => current.map((item) => item.id === drink.id
      ? { ...item, availability: !item.availability }
      : item));
  }

  async function extractMenu(file?: File) {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "xlsx", "csv", "docx", "jpg", "jpeg", "png", "webp"].includes(extension ?? "")) {
      setImportMessage("Choose a PDF, XLSX, CSV, DOCX, JPG, PNG, or WebP menu.");
      return;
    }
    if (file.size < 1 || file.size > MAX_DRINK_MENU_FILE_SIZE) {
      setImportMessage("Menu files must be smaller than 4 MB.");
      return;
    }

    setImporting(true);
    setImportMessage("");
    setImportWarnings([]);
    setReviewItems([]);
    setDuplicatePrompt(null);
    setReviewFileName(file.name);
    setImportStage("Uploading your menu…");
    setUploadProgress(0);
    try {
      const result = await uploadMenuForExtraction(
        file,
        (progress) => setUploadProgress(progress),
        () => setImportStage("Reading the menu and identifying products…"),
      );
      const importedItems = result.items.map((item) => ({
        ...item,
        reviewId: crypto.randomUUID(),
        selected: true,
        incompleteApproved: false,
      }));
      const importCounts = new Map<string, number>();
      for (const item of importedItems) {
        const identity = drinkIdentity(item);
        importCounts.set(identity, (importCounts.get(identity) ?? 0) + 1);
      }
      const reviewRows = importedItems.map((item) => ({
        ...item,
        selected: !savedIdentities.has(drinkIdentity(item)) &&
          importCounts.get(drinkIdentity(item)) === 1,
      }));
      setReviewItems(reviewRows);
      setImportWarnings(result.warnings);
      setImportStage("");
      setImportMessage(`Review ${reviewRows.length} extracted product${reviewRows.length === 1 ? "" : "s"} before importing.`);
    } catch (error) {
      setImportStage("");
      setImportMessage(error instanceof Error ? error.message : "Could not process this menu.");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function updateReviewItem(reviewId: string, patch: Partial<ReviewItem>) {
    setReviewItems((current) => current.map((item) =>
      item.reviewId === reviewId
        ? {
            ...item,
            ...patch,
            incompleteApproved: "incompleteApproved" in patch
              ? patch.incompleteApproved ?? false
              : false,
          }
        : item,
    ));
    setDuplicatePrompt(null);
  }

  function addReviewItem() {
    setReviewItems((current) => [
      ...current,
      {
        reviewId: crypto.randomUUID(),
        selected: true,
        incompleteApproved: false,
        name: "",
        brand: "",
        category: "Other",
        package_size: "",
        volume_ml: null,
        price: null,
        description: null,
        warnings: [],
      },
    ]);
  }

  async function approveImport(confirmDuplicates = false) {
    const selected = reviewItems.filter((item) => item.selected);
    if (!selected.length) {
      setImportMessage("Select at least one product to import.");
      return;
    }
    const incompleteIndex = selected.findIndex((item) =>
      !item.name.trim() ||
      !item.package_size?.trim() ||
      !isValidDrinkPrice(item.price) ||
      (item.volume_ml !== null && (!Number.isInteger(item.volume_ml) || item.volume_ml < 1 || item.volume_ml > 20000)) ||
      ((item.volume_ml === null || item.warnings.length > 0) && !item.incompleteApproved),
    );
    if (incompleteIndex !== -1) {
      const item = selected[incompleteIndex];
      setImportMessage(
        !item.name.trim() || !item.package_size?.trim() || !isValidDrinkPrice(item.price)
          ? `Complete the product name, package type and actual menu price for selected item ${incompleteIndex + 1}. A missing price cannot be imported.`
          : `Review the extraction warnings and confirm the remaining incomplete details for selected item ${incompleteIndex + 1}.`,
      );
      return;
    }

    setApproving(true);
    setImportMessage("");
    try {
      const response = await fetch("/api/owner/drinks/import", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm_duplicates: confirmDuplicates,
          items: selected.map((item) => ({
            name: item.name,
            brand: item.brand,
            category: item.category,
            package_size: item.package_size,
            volume_ml: item.volume_ml,
            price: item.price,
            description: item.description,
            availability: true,
            incomplete_approved: item.incompleteApproved,
          })),
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(isRecord(payload) && typeof payload.error === "string"
          ? payload.error
          : "Could not import the reviewed menu.");
      }
      if (!isRecord(payload) || typeof payload.imported !== "number" || !Array.isArray(payload.duplicates)) {
        throw new Error("The server returned an invalid approval response.");
      }
      const duplicateRows = payload.duplicates.filter(isRecord);
      if (payload.requires_confirmation === true) {
        const duplicateReviewIds = duplicateRows
          .map((duplicate) => duplicate.item_index)
          .filter((index): index is number => typeof index === "number" && Number.isInteger(index))
          .map((index) => selected[index - 1]?.reviewId)
          .filter((reviewId): reviewId is string => typeof reviewId === "string");
        setDuplicatePrompt({ reviewIds: duplicateReviewIds, count: duplicateRows.length });
        setImportMessage("Duplicate matches were found. Nothing was imported; choose whether to skip those entries or cancel.");
        return;
      }

      setReviewItems([]);
      setImportWarnings([]);
      setReviewFileName("");
      setDuplicatePrompt(null);
      const skipped = duplicateRows.length;
      setImportMessage(
        `Approved and added ${payload.imported} product${payload.imported === 1 ? "" : "s"} to your menu.` +
        (skipped ? ` Skipped ${skipped} duplicate entr${skipped === 1 ? "y" : "ies"}.` : ""),
      );
      router.refresh();
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : "Could not import the reviewed menu.");
    } finally {
      setApproving(false);
    }
  }

  function discardReview() {
    setReviewItems([]);
    setImportWarnings([]);
    setReviewFileName("");
    setDuplicatePrompt(null);
    setImportMessage("");
  }

  return (
    <div className="drinks-management space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-[var(--gold)] hover:underline">
        <ArrowLeft aria-hidden className="h-4 w-4" /> Owner dashboard
      </Link>

      <header className="drinks-management-header">
        <p>VENUE DRINKS MENU</p>
        <h1>Make your menu easy to find.</h1>
        <span>Import your current menu for review, or continue adding drinks one by one.</span>
      </header>

      <section className="drinks-import-panel">
        <div className="drinks-panel-heading">
          <div>
            <p className="drinks-panel-kicker">QUICK MENU IMPORT</p>
            <h2>Upload a drinks menu</h2>
            <p>We’ll extract product details for you to review. Nothing is saved until you approve it.</p>
          </div>
          <FileText aria-hidden className="drinks-panel-mark" />
        </div>

        <button
          type="button"
          className={`drinks-upload-zone${dragging ? " is-dragging" : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void extractMenu(event.dataTransfer.files[0]);
          }}
          disabled={importing}
        >
          <span className="drinks-upload-icon"><Upload aria-hidden /></span>
          <strong>{importing ? importStage : "Drop your menu here or choose a file"}</strong>
          <span>PDF, XLSX, CSV, DOCX, JPG, PNG or WebP · up to 4 MB</span>
          <span className="drinks-upload-action">Choose menu file</span>
        </button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept=".pdf,.xlsx,.csv,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp"
          onChange={(event) => void extractMenu(event.target.files?.[0])}
          disabled={importing}
        />

        {importing && (
          <div className="drinks-import-progress" role="status" aria-live="polite">
            <div className="drinks-progress-copy">
              <span>{importStage}</span>
              <span>{uploadProgress}% uploaded</span>
            </div>
            <div className="drinks-progress-track">
              <span
                className={importStage.startsWith("Reading") ? "is-processing" : ""}
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p>The menu is sent securely to the configured extraction service and is not stored in your menu until approval.</p>
          </div>
        )}

        {importMessage && <p role="status" className="drinks-import-message">{importMessage}</p>}

        {reviewItems.length > 0 && (
          <section className="drinks-review" aria-label="Review extracted menu">
            <div className="drinks-review-heading">
              <div>
                <p className="drinks-panel-kicker">OWNER REVIEW REQUIRED</p>
                <h3>Review extracted menu</h3>
                <p>{reviewFileName} · {selectedCount} of {reviewItems.length} selected</p>
              </div>
              <div className="drinks-review-actions">
                <Button type="button" variant="outline" onClick={addReviewItem}>
                  <Plus aria-hidden className="h-4 w-4" /> Add missing product
                </Button>
                <Button type="button" variant="ghost" onClick={discardReview}>Discard review</Button>
              </div>
            </div>

            {importWarnings.length > 0 && (
              <div className="drinks-review-warning" role="status">
                <AlertTriangle aria-hidden className="h-4 w-4" />
                <div>
                  <strong>Menu notes</strong>
                  <ul>{importWarnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}</ul>
                </div>
              </div>
            )}

            {duplicatePrompt && (
              <div className="drinks-review-warning" role="alert">
                <AlertTriangle aria-hidden className="h-4 w-4" />
                <div className="min-w-0 flex-1">
                  <strong>{duplicatePrompt.count} possible duplicate{duplicatePrompt.count === 1 ? "" : "s"} found</strong>
                  <p>No products have been imported yet. Duplicate matching uses this venue, name, brand, package type and volume.</p>
                  {duplicatePrompt.reviewIds.length > 0 && (
                    <ul>
                      {duplicatePrompt.reviewIds.map((reviewId) => {
                        const item = reviewItems.find((row) => row.reviewId === reviewId);
                        return item ? (
                          <li key={reviewId}>
                            {[item.brand, item.name].filter(Boolean).join(" ")} — {item.package_size}
                            {item.volume_ml ? ` · ${item.volume_ml} ml` : ""}
                          </li>
                        ) : null;
                      })}
                    </ul>
                  )}
                  <div className="drinks-duplicate-actions">
                    <Button type="button" disabled={approving} onClick={() => void approveImport(true)}>
                      {approving ? "Checking and importing…" : "Skip duplicates and import the rest"}
                    </Button>
                    <Button type="button" variant="outline" disabled={approving} onClick={() => setDuplicatePrompt(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {reviewGroups.map((group) => (
              <section key={group.category} className="drinks-review-group">
                <h4>{group.category} <span>{group.items.length}</span></h4>
                <div className="grid gap-3">
                  {group.items.map((item) => {
                    const identity = drinkIdentity(item);
                    const duplicate = savedIdentities.has(identity) ||
                      (reviewIdentityCounts.get(identity) ?? 0) > 1;
                    const warnings = [
                      ...item.warnings,
                      ...(duplicate ? ["Possible duplicate of a saved or extracted menu item."] : []),
                    ];
                    return (
                      <article key={item.reviewId} className={`drinks-review-item${duplicate ? " is-duplicate" : ""}`}>
                        <div className="drinks-review-item-top">
                          <label className="drinks-review-select">
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(event) => updateReviewItem(item.reviewId, { selected: event.target.checked })}
                            />
                            Import this item
                          </label>
                          {duplicate && <span className="drinks-duplicate-badge">Possible duplicate</span>}
                          <button
                            type="button"
                            className="drinks-remove-review"
                            aria-label={`Remove ${item.name || "unnamed product"} from review`}
                            onClick={() => setReviewItems((current) => current.filter((row) => row.reviewId !== item.reviewId))}
                          >
                            <Trash2 aria-hidden />
                          </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <label className="drinks-field">
                            Product name
                            <Input
                              value={item.name}
                              maxLength={120}
                              onChange={(event) => updateReviewItem(item.reviewId, { name: event.target.value })}
                            />
                          </label>
                          <label className="drinks-field">
                            Brand
                            <Input
                              value={item.brand}
                              maxLength={100}
                              onChange={(event) => updateReviewItem(item.reviewId, { brand: event.target.value })}
                            />
                          </label>
                          <label className="drinks-field">
                            Category
                            <select
                              value={item.category}
                              onChange={(event) => updateReviewItem(item.reviewId, { category: event.target.value as DrinkCategory })}
                            >
                              {DRINK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                            </select>
                          </label>
                          <label className="drinks-field">
                            Package / serving
                            <Input
                              value={item.package_size ?? ""}
                              maxLength={80}
                              placeholder="e.g. Bottle, glass, six-pack"
                              onChange={(event) => updateReviewItem(item.reviewId, { package_size: event.target.value || null })}
                            />
                          </label>
                          <label className="drinks-field">
                            Volume (ml)
                            <Input
                              type="number"
                              min="1"
                              max="20000"
                              step="1"
                              value={item.volume_ml ?? ""}
                              placeholder="Optional"
                              onChange={(event) => updateReviewItem(item.reviewId, {
                                volume_ml: event.target.value ? Number(event.target.value) : null,
                              })}
                            />
                          </label>
                          <label className="drinks-field">
                            Venue price (ZAR)
                            <Input
                              type="number"
                              min="0.01"
                              max="1000000"
                              step="0.01"
                              value={item.price ?? ""}
                              placeholder="Required"
                              onChange={(event) => updateReviewItem(item.reviewId, {
                                price: event.target.value ? Number(event.target.value) : null,
                              })}
                            />
                          </label>
                          <label className="drinks-field sm:col-span-2">
                            Description
                            <Input
                              value={item.description ?? ""}
                              maxLength={500}
                              onChange={(event) => updateReviewItem(item.reviewId, { description: event.target.value || null })}
                            />
                          </label>
                        </div>
                        {warnings.length > 0 && (
                          <ul className="drinks-item-warnings">
                            {warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}
                          </ul>
                        )}
                        {(item.warnings.length > 0 || item.volume_ml === null) && (
                          <label className="drinks-incomplete-approval">
                            <input
                              type="checkbox"
                              checked={item.incompleteApproved}
                              onChange={(event) => updateReviewItem(item.reviewId, {
                                incompleteApproved: event.target.checked,
                              })}
                            />
                            I reviewed the warnings, corrected required details, and accept any remaining unknown size or volume.
                          </label>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}

            {reviewItems.length > MAX_DRINK_MENU_ITEMS && (
              <p role="alert" className="drinks-review-warning">
                Import up to {MAX_DRINK_MENU_ITEMS} products at a time. Remove items or split the menu.
              </p>
            )}
            <div className="drinks-review-footer">
              <p>Only selected products will be added. Existing products are never replaced.</p>
              <Button
                type="button"
                disabled={approving || selectedCount === 0 || duplicatePrompt !== null}
                onClick={() => void approveImport()}
              >
                {approving ? "Adding approved products…" : `Approve and add ${selectedCount} product${selectedCount === 1 ? "" : "s"}`}
              </Button>
            </div>
          </section>
        )}
      </section>

      <section className="drinks-manual-panel">
        <div className="drinks-panel-heading">
          <div>
            <p className="drinks-panel-kicker">MANUAL ENTRY</p>
            <h2>{editingId ? "Edit a drink" : "Add a drink"}</h2>
            <p>Keep using the familiar form to add or update individual products.</p>
          </div>
          <Wine aria-hidden className="drinks-panel-mark" />
        </div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Input value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="Brand (optional)" maxLength={100} />
          <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Drink name" maxLength={120} required />
          <label className="drinks-field">
            Category
            <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as DrinkCategory })}>
              {DRINK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <Input value={form.package_size} onChange={(event) => setForm({ ...form, package_size: event.target.value })} placeholder="Package type (bottle, can...)" maxLength={80} required />
          <Input value={form.volume_ml} onChange={(event) => setForm({ ...form, volume_ml: event.target.value })} type="number" min="1" max="20000" step="1" placeholder="Volume in ml (optional)" />
          <Input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} type="number" min="0.01" max="1000000" step="0.01" placeholder="Venue price (ZAR)" required />
          <Textarea className="sm:col-span-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Description (optional)" maxLength={500} />
          <label className="drinks-field sm:col-span-2">
            Product image (JPG, PNG or WebP, up to 5 MB)
            <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] ?? null)} />
            {form.image_url && !imageFile && <span className="text-xs text-zinc-500">Current image will be kept unless replaced.</span>}
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" checked={form.availability} onChange={(event) => setForm({ ...form, availability: event.target.checked })} />
            Available to guests
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add drink"}</Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(blank); setImageFile(null); }}>
                Cancel
              </Button>
            )}
          </div>
          {message && <p role="status" className="text-sm text-[var(--gold)] sm:col-span-2">{message}</p>}
        </form>
      </section>

      <section className="drinks-saved-menu">
        <div className="drinks-panel-heading">
          <div>
            <p className="drinks-panel-kicker">LIVE VENUE LISTING</p>
            <h2>Your menu <span>({drinks.length})</span></h2>
            <p>Products approved here appear in your public venue menu.</p>
          </div>
        </div>
        {drinks.length === 0 ? (
          <div className="drinks-empty-state">
            <ImagePlus aria-hidden />
            <strong>Your drinks menu is empty</strong>
            <span>Import a menu for review or add your first drink above.</span>
          </div>
        ) : (
          <div className="space-y-5">
            {savedGroups.map((group) => (
              <section key={group.category} className="drinks-saved-group">
                <h3>{group.category}<span>{group.items.length}</span></h3>
                <div className="grid gap-3">
                  {group.items.map((drink) => (
                    <article key={drink.id} className="drinks-saved-item">
                      {drink.image_url ? (
                        <Image src={drink.image_url} alt="" width={56} height={56} unoptimized className="h-14 w-14 rounded-lg object-cover" />
                      ) : (
                        <span className="drinks-saved-icon"><Wine aria-hidden /></span>
                      )}
                      <div className="min-w-[10rem] flex-1">
                        <strong className="block">{[drink.brand, drink.name].filter(Boolean).join(" ")}</strong>
                        <span>{drink.package_size}{drink.volume_ml ? ` · ${drink.volume_ml} ml` : ""}</span>
                        <span className={drink.availability ? "is-available" : "is-unavailable"}>
                          {drink.availability ? "Available to guests" : "Unavailable"}
                        </span>
                      </div>
                      <strong className="drinks-saved-price">{formatRand(Number(drink.price))}</strong>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => void toggleAvailability(drink)}>
                          {drink.availability ? "Mark unavailable" : "Mark available"}
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => edit(drink)}>Edit</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => void remove(drink)}>Remove</Button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
