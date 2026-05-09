import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { ensureBotTextsTable, getAllBotTexts, saveBotText, BOT_TEXT_DEFAULTS } from "@/bot/bot-texts";

export async function GET() {
  if (hasRemoteAdminApi()) {
    return proxyAdminApi("/internal/bot-texts");
  }

  ensureBotTextsTable();
  return Response.json(getAllBotTexts());
}

export async function PUT(request: Request) {
  if (hasRemoteAdminApi()) {
    const body = await request.text();
    return proxyAdminApi("/internal/bot-texts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
    });
  }

  ensureBotTextsTable();
  const { key, text, image_url } = await request.json();

  if (!key || typeof text !== "string" || !(key in BOT_TEXT_DEFAULTS)) {
    return Response.json({ error: "Invalid key or text" }, { status: 400 });
  }

  saveBotText(key, text, image_url ?? null);
  return Response.json({ success: true });
}
