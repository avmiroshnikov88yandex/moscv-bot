import { hasRemoteAdminApi, proxyAdminApi } from "@/lib/admin-api";
import { Bot, InputFile } from "grammy";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

async function resolveImage(url: string | null): Promise<string | InputFile | null> {
  if (!url) return null;
  if (url.startsWith("https://")) return url;

  // Try reading local file directly (Next.js has access to public/uploads)
  if (url.startsWith("/uploads/") || url.startsWith("/api/uploads/")) {
    const filename = path.basename(url);
    const localPath = path.resolve(process.cwd(), "public", "uploads", filename);
    if (fs.existsSync(localPath)) {
      return new InputFile(localPath);
    }
  }

  const adminUrl = process.env.ADMIN_URL || process.env.NEXT_PUBLIC_ADMIN_URL;
  let fullUrl: string;
  if (url.startsWith("http://")) {
    fullUrl = url;
  } else if (url.startsWith("/") && adminUrl) {
    fullUrl = adminUrl.replace(/\/$/, "") + url;
  } else {
    return null;
  }

  if (fullUrl.startsWith("https://")) return fullUrl;

  try {
    const resp = await fetch(fullUrl);
    if (resp.ok) {
      const buffer = Buffer.from(await resp.arrayBuffer());
      return new InputFile(buffer, url.split("/").pop() || "image.jpg");
    }
  } catch (e) {
    console.error("Failed to fetch image:", fullUrl, e);
  }
  return null;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (hasRemoteAdminApi()) {
    return proxyAdminApi(`/internal/events/${id}/publish`, {
      method: "POST",
    });
  }

  // Direct publish (local dev / no remote API)
  const channelId = process.env.CHANNEL_CHAT_ID;
  if (!channelId) {
    return Response.json({ error: "CHANNEL_CHAT_ID is not configured" }, { status: 400 });
  }
  const token = process.env.BOT_TOKEN;
  if (!token) {
    return Response.json({ error: "BOT_TOKEN is not configured" }, { status: 400 });
  }

  const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), "..", "moscvichka.db");
  const db = new Database(dbPath, { readonly: false });
  db.pragma("journal_mode = WAL");

  try {
    const event = db.prepare("SELECT * FROM events WHERE id = ?").get(Number(id)) as Record<string, any> | undefined;
    if (!event) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const botOpts: any = {};
    const proxy = process.env.HTTPS_PROXY;
    if (proxy) {
      const { HttpsProxyAgent } = await import("https-proxy-agent");
      botOpts.client = { baseFetchConfig: { agent: new HttpsProxyAgent(proxy) } };
    }
    const bot = new Bot(token, botOpts);

    const dateText = event.event_date ? `\n${event.event_date}` : "";
    const priceText = event.price ? `\n${event.price} ₽` : "";
    const spotsText = event.max_participants ? `\nМест: ${event.max_participants}` : "";
    const text = `${event.title}${dateText}${priceText}\n\n${event.description}${spotsText}`;

    const me = await bot.api.getMe();
    const deepLink = `https://t.me/${me.username}?start=event_${id}`;
    const replyMarkup = { inline_keyboard: [[{ text: "Перейти", url: deepLink }]] };

    let msgId: number;
    const resolvedImage = await resolveImage(event.image_url);
    if (resolvedImage) {
      const sent = await bot.api.sendPhoto(channelId, resolvedImage, {
        caption: text,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      msgId = sent.message_id;
    } else {
      const sent = await bot.api.sendMessage(channelId, text, {
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      msgId = sent.message_id;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE events SET status = 'published', published_at = ?, channel_message_id = ? WHERE id = ?").run(now, msgId, Number(id));

    return Response.json({ success: true, message_id: msgId });
  } catch (err: any) {
    console.error("Failed to publish event:", err);
    return Response.json({ error: err.message || "Failed to publish" }, { status: 500 });
  } finally {
    db.close();
  }
}
