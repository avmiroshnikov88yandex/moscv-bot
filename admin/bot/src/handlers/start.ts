import { InlineKeyboard, InputFile } from "grammy";
import { getDb } from "../db.js";
import { getBotText, ensureBotTextsTable } from "../bot-texts.js";
import type { BotContext } from "../index.js";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs";

const YOKASSA_SHOP_ID = process.env.YOKASSA_SHOP_ID || "";
const YOKASSA_SECRET_KEY = process.env.YOKASSA_SECRET_KEY || "";

export const APPLY_LABEL = "Познакомиться с нами";
export const MENU_LABEL = "Главное меню";

const ADMIN_URL = process.env.ADMIN_URL || "";

function getUploadsDir(): string {
  const dataDir = process.env.DB_PATH ? path.dirname(process.env.DB_PATH) : path.resolve(".");
  const uploadsDir = path.join(dataDir, "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  return uploadsDir;
}

async function resolveImage(url: string | null): Promise<string | InputFile | null> {
  if (!url) return null;
  if (url.startsWith("https://")) return url;

  let buffer: Buffer | null = null;
  const filename = path.basename(url) || "image.jpg";

  if (url.startsWith("/uploads/") || url.startsWith("/api/uploads/")) {
    const localPath = path.join(getUploadsDir(), path.basename(url));
    if (fs.existsSync(localPath)) {
      buffer = fs.readFileSync(localPath);
    }
  }

  if (!buffer) {
    let fullUrl: string | null = null;
    if (url.startsWith("http://")) {
      fullUrl = url;
    } else if (url.startsWith("/") && ADMIN_URL) {
      fullUrl = ADMIN_URL.replace(/\/$/, "") + url;
    }
    if (fullUrl) {
      if (fullUrl.startsWith("https://")) return fullUrl;
      try {
        const resp = await fetch(fullUrl);
        if (resp.ok) buffer = Buffer.from(await resp.arrayBuffer());
      } catch (e) {
        console.error("Failed to fetch image:", fullUrl, e);
      }
    }
  }

  if (!buffer) return null;

  try {
    const normalized = await sharp(buffer)
      .resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    return new InputFile(normalized, filename.replace(/\.[^.]+$/, ".jpg"));
  } catch (e) {
    console.error("sharp resize failed, sending original:", e);
    return new InputFile(buffer, filename);
  }
}

async function sendWithOptionalImage(
  ctx: BotContext,
  key: string,
  extra: { parse_mode?: string; reply_markup?: any }
) {
  const { text, image_url } = getBotText(key);
  const resolved = await resolveImage(image_url);
  if (resolved) {
    await ctx.replyWithPhoto(resolved, {
      caption: text,
      parse_mode: extra.parse_mode as any,
      reply_markup: extra.reply_markup,
    });
  } else {
    await ctx.reply(text, {
      parse_mode: extra.parse_mode as any,
      reply_markup: extra.reply_markup,
      link_preview_options: { is_disabled: true },
    });
  }
}

function getHomeInlineKeyboard() {
  return new InlineKeyboard()
    .text("Познакомиться с нами", "start_questionnaire");
}

async function sendHeroCard(ctx: BotContext) {
  await sendWithOptionalImage(ctx, "welcome", {
    parse_mode: "HTML",
    reply_markup: getHomeInlineKeyboard(),
  });
}

async function createYooKassaPayment(eventId: number, userId: number, amount: number, description: string): Promise<string | null> {
  if (!YOKASSA_SHOP_ID || !YOKASSA_SECRET_KEY) return null;

  const idempotencyKey = `event_${eventId}_user_${userId}_${Date.now()}`;
  const paymentBody = {
    amount: { value: String(amount) + ".00", currency: "RUB" },
    confirmation: { type: "redirect", return_url: "https://t.me" },
    capture: true,
    description,
    metadata: { event_id: String(eventId), user_id: String(userId) },
  };

  try {
    const res = await fetch("https://api.yookassa.ru/v3/payments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotence-Key": idempotencyKey,
        "Authorization": "Basic " + Buffer.from(`${YOKASSA_SHOP_ID}:${YOKASSA_SECRET_KEY}`).toString("base64"),
      },
      body: JSON.stringify(paymentBody),
    });
    const data = await res.json() as Record<string, any>;
    if (!res.ok) {
      console.error("YooKassa API error:", res.status, JSON.stringify(data));
      return null;
    }

    // Save payment record
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO payments (user_id, payment_id, amount, currency, status, created_at) VALUES (?, ?, ?, 'RUB', 'pending', ?)"
    ).run(userId, data.id, String(amount), now);

    return data.confirmation?.confirmation_url || null;
  } catch (err) {
    console.error("YooKassa payment creation error:", err);
    return null;
  }
}

async function handleEventDeepLink(ctx: BotContext, eventId: number) {
  const db = getDb();
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply("Не удалось определить пользователя.");
    return;
  }

  // Get event first (we show info to everyone)
  const event = db.prepare("SELECT * FROM events WHERE id = ? LIMIT 1").get(eventId) as Record<string, any> | undefined;
  if (!event) {
    await ctx.reply("Мероприятие не найдено.");
    return;
  }

  // Check if user is an approved member
  const member = db.prepare("SELECT * FROM approved_members WHERE user_id = ? LIMIT 1").get(userId) as Record<string, any> | undefined;
  if (!member) {
    // Check application status
    const application = db.prepare(
      "SELECT status FROM applications WHERE user_id = ? ORDER BY id DESC LIMIT 1"
    ).get(userId) as { status: string } | undefined;

    const dateText = event.event_date ? `\n${event.event_date}` : "";
    const priceText = event.price ? `\n${event.price} ₽` : "";
    const eventInfo = `<b>${event.title}</b>${dateText}${priceText}\n\n${event.description}`;

    if (!application) {
      // No application — show event info + prompt to apply
      const keyboard = new InlineKeyboard()
        .text("Познакомиться с нами", "start_questionnaire");
      await ctx.reply(
        eventInfo + "\n\n───────────────\n\nДля записи на мероприятие нужно стать участницей сообщества. Заполните анкету — это займёт пару минут!",
        { parse_mode: "HTML", reply_markup: keyboard }
      );
    } else if (application.status === "pending") {
      await ctx.reply(
        eventInfo + "\n\n━━━━━━━━━━━━━━━\n\n Ваша заявка на рассмотрении. Как только её одобрят, вы сможете записаться на это мероприятие.",
        { parse_mode: "HTML" }
      );
    } else if (application.status === "rejected") {
      const keyboard = new InlineKeyboard()
        .text("Подать новую анкету", "start_questionnaire");
      await ctx.reply(
        eventInfo + "\n\n───────────────\n\nК сожалению, ваша предыдущая заявка была отклонена. Вы можете подать новую.",
        { parse_mode: "HTML", reply_markup: keyboard }
      );
    }
    return;
  }

  // Check if already registered
  const existing = db.prepare("SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?").get(eventId, userId) as Record<string, any> | undefined;
  if (existing) {
    const paidStatus = existing.payment_status === "paid" ? "Оплачено" : "Ожидает оплаты";
    await ctx.reply(`Вы уже записаны на «${event.title}».\nСтатус: ${paidStatus}`);
    return;
  }

  // Check max participants
  let remaining: number | null = null;
  if (event.max_participants) {
    const { count } = db.prepare("SELECT COUNT(*) as count FROM event_registrations WHERE event_id = ?").get(eventId) as { count: number };
    remaining = event.max_participants - count;
    if (remaining <= 0) {
      await ctx.reply("К сожалению, все места на это мероприятие уже заняты.");
      return;
    }
  }

  // Build event details message
  const dateText = event.event_date ? `\n${event.event_date}` : "";
  const spotsText = remaining !== null ? `\nОсталось мест: ${remaining}` : "";
  const priceText = event.price ? `\n${event.price} ₽` : "";
  const text = `<b>${event.title}</b>${dateText}${priceText}\n\n${event.description}${spotsText}`;

  // If event has a price and YooKassa is configured — show "Оплатить" button
  if (event.price && YOKASSA_SHOP_ID && YOKASSA_SECRET_KEY) {
    // Pre-register (unpaid)
    const now = new Date().toISOString();
    db.prepare(
      "INSERT OR IGNORE INTO event_registrations (event_id, user_id, full_name, payment_status, registered_at) VALUES (?, ?, ?, 'unpaid', ?)"
    ).run(eventId, userId, member.full_name || ctx.from.first_name, now);

    const paymentUrl = await createYooKassaPayment(
      eventId, userId, event.price,
      `Мероприятие: ${event.title}`
    );

    if (paymentUrl) {
      const keyboard = new InlineKeyboard().url("Оплатить", paymentUrl);
      const resolvedImg = await resolveImage(event.image_url);
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: text, parse_mode: "HTML", reply_markup: keyboard,
        });
      } else {
        await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard });
      }
    } else {
      await ctx.reply("Произошла ошибка при создании платежа. Попробуйте позже.");
    }
  } else {
    // Free event — register immediately
    const now = new Date().toISOString();
    db.prepare(
      "INSERT OR IGNORE INTO event_registrations (event_id, user_id, full_name, payment_status, registered_at) VALUES (?, ?, ?, 'free', ?)"
    ).run(eventId, userId, member.full_name || ctx.from.first_name, now);

    const resolvedImg = await resolveImage(event.image_url);
    if (resolvedImg) {
      await ctx.replyWithPhoto(resolvedImg, {
          caption: text + "\n\nВы успешно записаны!", parse_mode: "HTML",
      });
    } else {
      await ctx.reply(text + "\n\nВы успешно записаны!", { parse_mode: "HTML" });
    }
  }
}

async function sendMemberEventsMenu(ctx: BotContext, userId: number) {
  const db = getDb();
  const events = db.prepare(
    "SELECT * FROM events WHERE status = 'published' ORDER BY id DESC"
  ).all() as Record<string, any>[];

  if (events.length === 0) {
    await ctx.reply(
      "Добро пожаловать!\n\nСейчас нет запланированных мероприятий. Следите за обновлениями в канале!",
      { parse_mode: "HTML" }
    );
    return;
  }

  await ctx.reply("Доступные мероприятия:", { parse_mode: "HTML" });

  for (const event of events) {
    const reg = db.prepare(
      "SELECT payment_status FROM event_registrations WHERE event_id = ? AND user_id = ?"
    ).get(event.id, userId) as { payment_status: string } | undefined;

    // Count current registrations for spot tracking
    let remaining: number | null = null;
    if (event.max_participants) {
      const { count } = db.prepare("SELECT COUNT(*) as count FROM event_registrations WHERE event_id = ?").get(event.id) as { count: number };
      remaining = event.max_participants - count;
    }

    const dateText = event.event_date ? `\n${event.event_date}` : "";
    const priceText = event.price ? `\n${event.price} ₽` : "";
    const spotsText = remaining !== null ? `\nОсталось мест: ${remaining > 0 ? remaining : 0}` : "";
    const text = `<b>${event.title}</b>${dateText}${priceText}\n\n${event.description}${spotsText}`;

    if (reg?.payment_status === "paid") {
      const resolvedImg = await resolveImage(event.image_url);
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: text + "\n\nОплачено", parse_mode: "HTML",
        });
      } else {
        await ctx.reply(text + "\n\nОплачено", { parse_mode: "HTML" });
      }
    } else if (reg?.payment_status === "free") {
      const resolvedImg = await resolveImage(event.image_url);
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: text + "\n\nВы записаны", parse_mode: "HTML",
        });
      } else {
        await ctx.reply(text + "\n\nВы записаны", { parse_mode: "HTML" });
      }
    } else if (remaining !== null && remaining <= 0) {
      // Event is full — show info without registration
      const resolvedImg = await resolveImage(event.image_url);
      const fullText = text + "\n\nК сожалению, все места заняты";
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: fullText, parse_mode: "HTML",
        });
      } else {
        await ctx.reply(fullText, { parse_mode: "HTML" });
      }
    } else if (event.price && YOKASSA_SHOP_ID && YOKASSA_SECRET_KEY) {
      // Needs payment — pre-register if not yet
      if (!reg) {
        const member = db.prepare("SELECT full_name FROM approved_members WHERE user_id = ? LIMIT 1").get(userId) as { full_name: string } | undefined;
        const now = new Date().toISOString();
        db.prepare(
          "INSERT OR IGNORE INTO event_registrations (event_id, user_id, full_name, payment_status, registered_at) VALUES (?, ?, ?, 'unpaid', ?)"
        ).run(event.id, userId, member?.full_name || ctx.from?.first_name || "", now);
      }

      const paymentUrl = await createYooKassaPayment(
        event.id, userId, event.price,
        `Мероприятие: ${event.title}`
      );
      const keyboard = paymentUrl
        ? new InlineKeyboard().url("Оплатить", paymentUrl)
        : undefined;

      const resolvedImg = await resolveImage(event.image_url);
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: text, parse_mode: "HTML", reply_markup: keyboard,
        });
      } else {
        await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard });
      }
    } else {
      // Free event — register
      if (!reg) {
        const member = db.prepare("SELECT full_name FROM approved_members WHERE user_id = ? LIMIT 1").get(userId) as { full_name: string } | undefined;
        const now = new Date().toISOString();
        db.prepare(
          "INSERT OR IGNORE INTO event_registrations (event_id, user_id, full_name, payment_status, registered_at) VALUES (?, ?, ?, 'free', ?)"
        ).run(event.id, userId, member?.full_name || ctx.from?.first_name || "", now);
      }

      const resolvedImg = await resolveImage(event.image_url);
      if (resolvedImg) {
        await ctx.replyWithPhoto(resolvedImg, {
          caption: text + "\n\nВы записаны!", parse_mode: "HTML",
        });
      } else {
        await ctx.reply(text + "\n\nВы записаны!", { parse_mode: "HTML" });
      }
    }
  }
}

export async function handleStart(ctx: BotContext) {
  ensureBotTextsTable();

  // Check for deep-link payload (/start event_123, /start join, etc.)
  const payload = (ctx.match as string) || "";

  // Handle event deep-link: /start event_<id>
  const eventMatch = payload.match(/^event_(\d+)$/);
  if (eventMatch) {
    await handleEventDeepLink(ctx, Number(eventMatch[1]));
    return;
  }

  // If user is an approved member — show events menu
  const userId = ctx.from?.id;
  if (userId) {
    const db = getDb();
    const member = db.prepare(
      "SELECT id FROM approved_members WHERE user_id = ? LIMIT 1"
    ).get(userId);
    if (member) {
      await sendMemberEventsMenu(ctx, userId);
      return;
    }
  }

  // Default welcome screen for non-members
  await sendHeroCard(ctx);
}

export async function handleMenu(ctx: BotContext) {
  ensureBotTextsTable();
  const userId = ctx.from?.id;
  if (userId) {
    const db = getDb();
    const member = db.prepare(
      "SELECT id FROM approved_members WHERE user_id = ? LIMIT 1"
    ).get(userId);
    if (member) {
      await sendMemberEventsMenu(ctx, userId);
      return;
    }
  }
  await sendHeroCard(ctx);
}
