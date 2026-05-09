import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { applications } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notifyBot } from "@/lib/bot-api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/applications/${id}/reject`, {
      method: "POST",
    })
  }

  const appId = Number(id);

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, appId));

  if (!application) {
    return Response.json({ error: "Application not found" }, { status: 404 });
  }

  if (application.status !== "pending") {
    return Response.json(
      { error: "Application already reviewed" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();

  await db
    .update(applications)
    .set({ status: "rejected", reviewed_at: now })
    .where(eq(applications.id, appId));

  // Notify bot to send rejection message
  await notifyBot("reject", application.user_id);

  return Response.json({ success: true, status: "rejected" });
}
