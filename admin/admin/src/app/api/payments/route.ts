import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { payments } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/payments")
  }

  const rows = await db
    .select()
    .from(payments)
    .orderBy(desc(payments.id));
  return Response.json(rows);
}
