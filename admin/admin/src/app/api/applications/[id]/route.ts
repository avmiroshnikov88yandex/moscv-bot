import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { applications } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/applications/${id}`)
  }

  const appId = Number(id);

  const [app] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, appId));

  if (!app) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json(app);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/applications/${id}`, { method: "DELETE" });
  }

  const appId = Number(id);

  const [app] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, appId));

  if (!app) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  await db.delete(applications).where(eq(applications.id, appId));
  return Response.json({ success: true });
}
