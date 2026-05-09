import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { getDb } from "@/bot/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/events/${id}/registrations`);
  }

  const db = getDb();
  const rows = db.prepare("SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC").all(Number(id));
  return Response.json(rows);
}
