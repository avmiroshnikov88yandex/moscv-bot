import { db as drizzleDb } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { approvedMembers } from "@/lib/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export async function GET() {
  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/members")
  }

  const rows = await drizzleDb
    .select({
      id: approvedMembers.id,
      user_id: approvedMembers.user_id,
      full_name: approvedMembers.full_name,
      phone: approvedMembers.phone,
      email: approvedMembers.email,
      brand: approvedMembers.brand,
      instagram: approvedMembers.instagram,
      about: approvedMembers.about,
      approved_at: approvedMembers.approved_at,
      payment_status: sql<string>`
        CASE 
          WHEN ${approvedMembers.payment_status} = 'paid' THEN 'paid'
          WHEN EXISTS (SELECT 1 FROM event_registrations er WHERE er.user_id = ${approvedMembers.user_id} AND er.payment_status = 'paid') THEN 'paid'
          ELSE ${approvedMembers.payment_status}
        END`,
      payment_id: approvedMembers.payment_id,
      paid_at: approvedMembers.paid_at,
    })
    .from(approvedMembers)
    .orderBy(desc(approvedMembers.id));
  return Response.json(rows);
}

export async function DELETE(request: Request) {
  const { id } = await request.json() as { id: number };
  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }

  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/members", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }

  await drizzleDb.delete(approvedMembers).where(eq(approvedMembers.id, id));
  return Response.json({ success: true });
}
