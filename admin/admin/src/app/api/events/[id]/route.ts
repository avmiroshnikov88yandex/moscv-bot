import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { getDb } from "@/bot/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/events/${id}`);
  }

  const db = getDb();
  const event = db.prepare("SELECT * FROM events WHERE id = ?").get(Number(id));
  if (!event) return Response.json({ error: "Not found" }, { status: 404 });

  const regs = db.prepare("SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC").all(Number(id));
  return Response.json({ ...(event as Record<string, unknown>), registrations: regs });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (hasRemoteAdminApi()) {
    const body = await request.text();
    return proxyAdminApi(`/internal/events/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
    });
  }

  const db = getDb();
  const { title, description, image_url, event_date, max_participants, price } = await request.json();
  db.prepare(
    "UPDATE events SET title = ?, description = ?, image_url = ?, event_date = ?, max_participants = ?, price = ? WHERE id = ?"
  ).run(title || "", description || "", image_url || null, event_date || null, max_participants || null, price || null, Number(id));

  return Response.json({ success: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/events/${id}`, { method: "DELETE" });
  }

  const db = getDb();
  db.prepare("DELETE FROM event_registrations WHERE event_id = ?").run(Number(id));
  db.prepare("DELETE FROM events WHERE id = ?").run(Number(id));
  return Response.json({ success: true });
}
