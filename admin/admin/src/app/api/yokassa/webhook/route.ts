import { NextRequest } from "next/server";
import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";

// Proxy YooKassa webhooks to the bot's internal API
export async function POST(request: NextRequest) {
  if (hasRemoteAdminApi()) {
    const body = await request.text();
    return proxyAdminApi("/api/yokassa/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  }

  // Local dev fallback — just acknowledge
  return Response.json({ success: true });
}
