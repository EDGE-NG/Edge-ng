/**
 * Shared by the Checklist page and its draft editor (Tasks D1 and D2).
 */
import type { ChecklistView } from "@/lib/checklist-view";
import type { Category } from "@/lib/edge-builder";

/** Figma 41: Context first, then Entry, Confirmation and Risk. Invalidation and Notes follow when used. */
export const GROUP_ORDER: Category[] = ["context", "entry", "confirmation", "risk", "invalidation", "note"];
export const GROUP_LABEL: Record<Category, string> = {
  context: "Context",
  entry: "Entry",
  confirmation: "Confirmation",
  risk: "Risk",
  invalidation: "Invalidation",
  note: "Notes",
};

/** The checklist's conversation; with edit, it opens with the chat box ready (new rules are described there). */
export function chatHref(c: ChecklistView, edit = false): string {
  return c.chatId ? `/checklist?c=${c.chatId}${edit ? "&edit=1" : ""}` : "/checklist?new=1";
}
