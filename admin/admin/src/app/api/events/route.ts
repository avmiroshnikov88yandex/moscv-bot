import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { getDb } from "@/bot/db";

export async function GET() {
  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/events");
  }

  const db = getDb();
  const rows = db.prepare("SELECT * FROM events ORDER BY id DESC").all();
  return Response.json(rows);
}

export async function POST(request: Request) {
  if (hasRemoteAdminApi()) {
    const body = await request.text();
    return proxyAdminApi("/internal/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  }

  const db = getDb();
  const { title, description, image_url, event_date, max_participants, price } = await request.json();

  if (!title) {
    return Response.json({ error: "title is required" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const result = db.prepare(
    "INSERT INTO events (title, description, image_url, event_date, max_participants, price, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)"
  ).run(title, description || "", image_url || null, event_date || null, max_participants || null, price || null, now);

  return Response.json({ success: true, id: Number(result.lastInsertRowid) });
}
