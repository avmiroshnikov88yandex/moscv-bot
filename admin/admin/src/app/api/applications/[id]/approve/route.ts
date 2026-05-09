import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { applications, approvedMembers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notifyBot } from "@/lib/bot-api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/applications/${id}/approve`, {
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

  // Update application status
  await db
    .update(applications)
    .set({ status: "approved", reviewed_at: now })
    .where(eq(applications.id, appId));

  // Add to approved members
  await db.insert(approvedMembers).values({
    user_id: application.user_id,
    full_name: application.full_name,
    phone: application.phone,
    email: application.email,
    brand: application.brand,
    instagram: application.instagram,
    about: application.about,
    approved_at: now,
  });

  // Notify bot to send approval message
  await notifyBot("approve", application.user_id);

  return Response.json({ success: true, status: "approved" });
}
