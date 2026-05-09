import { db } from "@/lib/db";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { applications } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  if (hasRemoteAdminApi()) {
    const search = request.nextUrl.search || ""
    return proxyAdminApi(`/internal/applications${search}`)
  }

  const { searchParams } = request.nextUrl;
  const status = searchParams.get("status");

  const query = status
    ? db.select().from(applications).where(eq(applications.status, status)).orderBy(desc(applications.id))
    : db.select().from(applications).orderBy(desc(applications.id));

  const rows = await query;
  return Response.json(rows);
}
