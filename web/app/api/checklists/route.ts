import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { loadChecklists } from "@/lib/checklist-view";

/**
 * GET -> { checklists: ChecklistView[] } for the Checklist page (Task D1):
 * each checklist's active version with its rules grouped for display, how
 * many are ready, and the drafts waiting for approval. Read only.
 */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  return NextResponse.json({ checklists: await loadChecklists(user.id) });
}
