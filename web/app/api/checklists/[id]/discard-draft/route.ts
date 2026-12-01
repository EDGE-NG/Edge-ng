import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadItems, replaceDraftItems } from "@/lib/edge-builder";

interface Params {
  params: Promise<{ id: string }>;
}

/**
 * POST -> discard the open draft's edits (Task D2, Figma 46 "Discard draft"):
 * the draft goes back to an exact copy of the active version, the way
 * approval leaves it. Rule keys are kept, so examples stay attached. The
 * active version is never touched (PR-CL-3).
 */
export async function POST(_req: Request, { params }: Params) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const { id } = await params;

  const list = await db.one<{ active_version_id: string | null }>(
    "SELECT active_version_id FROM checklists WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
    id,
    user.id
  );
  if (!list) return NextResponse.json({ error: "Checklist not found." }, { status: 404 });
  if (!list.active_version_id) {
    return NextResponse.json({ error: "This checklist has no approved version to go back to." }, { status: 409 });
  }
  const [active, draft] = await Promise.all([
    db.one<{ source_text: string | null }>(
      "SELECT source_text FROM checklist_versions WHERE id = ? AND user_id = ?",
      list.active_version_id,
      user.id
    ),
    db.one<{ id: string }>(
      `SELECT id FROM checklist_versions WHERE checklist_id = ? AND user_id = ? AND status = 'draft'
       ORDER BY version_number DESC LIMIT 1`,
      id,
      user.id
    ),
  ]);
  if (!draft) return NextResponse.json({ error: "There is no draft to discard." }, { status: 409 });

  await replaceDraftItems(draft.id, active?.source_text ?? "", await loadItems(list.active_version_id));
  return NextResponse.json({ ok: true });
}
