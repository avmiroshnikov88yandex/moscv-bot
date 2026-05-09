import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { applications, approvedMembers, payments } from "@/lib/db/schema";
import { eq, count } from "drizzle-orm";

async function getStats() {
  const [totalApps] = await db.select({ count: count() }).from(applications);
  const [pendingApps] = await db
    .select({ count: count() })
    .from(applications)
    .where(eq(applications.status, "pending"));
  const [approvedApps] = await db
    .select({ count: count() })
    .from(applications)
    .where(eq(applications.status, "approved"));
  const [rejectedApps] = await db
    .select({ count: count() })
    .from(applications)
    .where(eq(applications.status, "rejected"));
  const [totalMembers] = await db
    .select({ count: count() })
    .from(approvedMembers);
  const [totalPayments] = await db
    .select({ count: count() })
    .from(payments)
    .where(eq(payments.status, "confirmed"));

  return {
    total: totalApps.count,
    pending: pendingApps.count,
    approved: approvedApps.count,
    rejected: rejectedApps.count,
    members: totalMembers.count,
    payments: totalPayments.count,
  };
}

export async function GET() {
  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/stats")
  }

  const stats = await getStats();
  return Response.json(stats);
}
