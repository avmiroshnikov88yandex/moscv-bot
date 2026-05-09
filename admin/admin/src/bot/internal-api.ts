import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { URL } from "node:url"
import { InputFile } from "grammy"
import { notifyBot } from "../lib/bot-api"
import { getDb } from "./db"
import { ensureBotTextsTable, getAllBotTexts, saveBotText, BOT_TEXT_DEFAULTS } from "./bot-texts"
import path from "node:path"
import fs from "node:fs"
import crypto from "node:crypto"

let botInstance: { api: { sendMessage: Function; sendPhoto: Function; getMe: Function } } | null = null

export function setBotInstance(bot: { api: { sendMessage: Function; sendPhoto: Function; getMe: Function } }) {
  botInstance = bot
}

async function resolveImage(url: string | null): Promise<string | InputFile | null> {
  if (!url) return null;
  if (url.startsWith("https://")) return url;

  // Try reading local file directly from uploads dir
  if (url.startsWith("/uploads/") || url.startsWith("/api/uploads/")) {
    const filename = path.basename(url);
    const localPath = path.join(getUploadsDir(), filename);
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

type JsonValue = Record<string, unknown> | unknown[]

function sendJson(res: ServerResponse, status: number, payload: JsonValue) {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.end(JSON.stringify(payload))
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on("data", (c: Buffer) => chunks.push(c))
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString()))
      } catch {
        resolve({})
      }
    })
    req.on("error", reject)
  })
}

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on("data", (c: Buffer) => chunks.push(c))
    req.on("end", () => resolve(Buffer.concat(chunks)))
    req.on("error", reject)
  })
}

function getUploadsDir(): string {
  const dataDir = process.env.DB_PATH ? path.dirname(process.env.DB_PATH) : path.resolve(__dirname, "..", "..", "..")
  const uploadsDir = path.join(dataDir, "uploads")
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })
  return uploadsDir
}

function isAuthorized(request: IncomingMessage) {
  const secret = process.env.ADMIN_API_SECRET
  if (!secret) {
    return true
  }

  return request.headers["x-admin-api-key"] === secret
}

function getStats() {
  const db = getDb()
  const total = db.prepare("SELECT COUNT(*) as count FROM applications").get() as { count: number }
  const pending = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'pending'").get() as { count: number }
  const approved = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'approved'").get() as { count: number }
  const rejected = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'rejected'").get() as { count: number }
  const members = db.prepare("SELECT COUNT(*) as count FROM approved_members").get() as { count: number }
  const payments = db.prepare("SELECT COUNT(*) as count FROM payments WHERE status = 'confirmed'").get() as { count: number }

  return {
    total: total.count,
    pending: pending.count,
    approved: approved.count,
    rejected: rejected.count,
    members: members.count,
    payments: payments.count,
  }
}

async function handleApprove(id: number) {
  const db = getDb()
  const application = db.prepare("SELECT * FROM applications WHERE id = ? LIMIT 1").get(id) as Record<string, any> | undefined

  if (!application) {
    return { status: 404, payload: { error: "Application not found" } }
  }

  if (application.status !== "pending") {
    return { status: 400, payload: { error: "Application already reviewed" } }
  }

  const now = new Date().toISOString()
  db.prepare("UPDATE applications SET status = 'approved', reviewed_at = ? WHERE id = ?").run(now, id)
  db.prepare(
    `INSERT INTO approved_members
     (user_id, full_name, phone, email, brand, instagram, about, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    application.user_id,
    application.full_name,
    application.phone,
    application.email,
    application.brand,
    application.instagram,
    application.about,
    now
  )

  await notifyBot("approve", application.user_id)
  return { status: 200, payload: { success: true, status: "approved" } }
}

async function handleReject(id: number) {
  const db = getDb()
  const application = db.prepare("SELECT * FROM applications WHERE id = ? LIMIT 1").get(id) as Record<string, any> | undefined

  if (!application) {
    return { status: 404, payload: { error: "Application not found" } }
  }

  if (application.status !== "pending") {
    return { status: 400, payload: { error: "Application already reviewed" } }
  }

  const now = new Date().toISOString()
  db.prepare("UPDATE applications SET status = 'rejected', reviewed_at = ? WHERE id = ?").run(now, id)
  await notifyBot("reject", application.user_id)
  return { status: 200, payload: { success: true, status: "rejected" } }
}

export function startInternalApiServer() {
  const port = Number(process.env.PORT)
  if (!port) {
    console.log("Internal admin API disabled: PORT is not set")
    return
  }

  const server = createServer(async (req, res) => {
    if (!req.url || !req.method) {
      sendJson(res, 400, { error: "Bad request" })
      return
    }

    const url = new URL(req.url, `http://127.0.0.1:${port}`)
    const db = getDb()

    try {
      if (url.pathname === "/health") {
        sendJson(res, 200, { ok: true })
        return
      }

      if (!isAuthorized(req)) {
        sendJson(res, 401, { error: "Unauthorized" })
        return
      }

      if (req.method === "GET" && url.pathname === "/internal/stats") {
        sendJson(res, 200, getStats())
        return
      }

      if (req.method === "GET" && url.pathname === "/internal/applications") {
        const status = url.searchParams.get("status")
        const rows = status
          ? db.prepare("SELECT * FROM applications WHERE status = ? ORDER BY id DESC").all(status)
          : db.prepare("SELECT * FROM applications ORDER BY id DESC").all()
        sendJson(res, 200, rows)
        return
      }

      if (req.method === "GET" && url.pathname === "/internal/members") {
        const rows = db.prepare("SELECT * FROM approved_members ORDER BY id DESC").all()
        sendJson(res, 200, rows)
        return
      }

      if (req.method === "DELETE" && url.pathname === "/internal/members") {
        const body = await readBody(req)
        const id = Number(body.id)
        if (!id) { sendJson(res, 400, { error: "id is required" }); return }
        db.prepare("DELETE FROM approved_members WHERE id = ?").run(id)
        sendJson(res, 200, { success: true })
        return
      }

      if (req.method === "GET" && url.pathname === "/internal/payments") {
        const rows = db.prepare("SELECT * FROM payments ORDER BY id DESC").all()
        sendJson(res, 200, rows)
        return
      }

      const applicationMatch = url.pathname.match(/^\/internal\/applications\/(\d+)$/)
      if (req.method === "GET" && applicationMatch) {
        const row = db.prepare("SELECT * FROM applications WHERE id = ? LIMIT 1").get(Number(applicationMatch[1]))

        if (!row) {
          sendJson(res, 404, { error: "Not found" })
          return
        }

        sendJson(res, 200, row as Record<string, unknown>)
        return
      }

      const approveMatch = url.pathname.match(/^\/internal\/applications\/(\d+)\/approve$/)
      if (req.method === "POST" && approveMatch) {
        const result = await handleApprove(Number(approveMatch[1]))
        sendJson(res, result.status, result.payload)
        return
      }

      const rejectMatch = url.pathname.match(/^\/internal\/applications\/(\d+)\/reject$/)
      if (req.method === "POST" && rejectMatch) {
        const result = await handleReject(Number(rejectMatch[1]))
        sendJson(res, result.status, result.payload)
        return
      }

      if (req.method === "DELETE" && applicationMatch) {
        const id = Number(applicationMatch[1])
        const row = db.prepare("SELECT id FROM applications WHERE id = ? LIMIT 1").get(id)
        if (!row) { sendJson(res, 404, { error: "Not found" }); return }
        db.prepare("DELETE FROM applications WHERE id = ?").run(id)
        sendJson(res, 200, { success: true })
        return
      }

      if (req.method === "GET" && url.pathname === "/internal/bot-texts") {
        ensureBotTextsTable()
        sendJson(res, 200, getAllBotTexts())
        return
      }

      if (req.method === "PUT" && url.pathname === "/internal/bot-texts") {
        ensureBotTextsTable()
        const body = await readBody(req)
        const { key, text, image_url } = body as { key?: string; text?: string; image_url?: string | null }
        if (!key || typeof text !== "string" || !(key in BOT_TEXT_DEFAULTS)) {
          sendJson(res, 400, { error: "Invalid key or text" })
          return
        }
        saveBotText(key, text, image_url ?? null)
        sendJson(res, 200, { success: true })
        return
      }

      // ── Events ──────────────────────────────────────────────────

      if (req.method === "GET" && url.pathname === "/internal/events") {
        const rows = db.prepare("SELECT * FROM events ORDER BY id DESC").all()
        sendJson(res, 200, rows as JsonValue)
        return
      }

      const eventByIdMatch = url.pathname.match(/^\/internal\/events\/(\d+)$/)
      if (req.method === "GET" && eventByIdMatch) {
        const event = db.prepare("SELECT * FROM events WHERE id = ?").get(Number(eventByIdMatch[1]))
        if (!event) { sendJson(res, 404, { error: "Not found" }); return }
        const regs = db.prepare("SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC").all(Number(eventByIdMatch[1]))
        sendJson(res, 200, { ...(event as Record<string, unknown>), registrations: regs })
        return
      }

      if (req.method === "POST" && url.pathname === "/internal/events") {
        const body = await readBody(req)
        const { title, description, image_url, event_date, max_participants, price } = body as {
          title?: string; description?: string; image_url?: string; event_date?: string; max_participants?: number; price?: number
        }
        if (!title) { sendJson(res, 400, { error: "title is required" }); return }
        const now = new Date().toISOString()
        const result = db.prepare(
          "INSERT INTO events (title, description, image_url, event_date, max_participants, price, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)"
        ).run(title, description || "", image_url || null, event_date || null, max_participants || null, price || null, now)
        sendJson(res, 200, { success: true, id: Number(result.lastInsertRowid) })
        return
      }

      if (req.method === "PUT" && eventByIdMatch) {
        const id = Number(eventByIdMatch[1])
        const body = await readBody(req)
        const { title, description, image_url, event_date, max_participants, price } = body as {
          title?: string; description?: string; image_url?: string; event_date?: string; max_participants?: number; price?: number
        }
        db.prepare(
          "UPDATE events SET title = ?, description = ?, image_url = ?, event_date = ?, max_participants = ?, price = ? WHERE id = ?"
        ).run(title || "", description || "", image_url || null, event_date || null, max_participants || null, price || null, id)
        sendJson(res, 200, { success: true })
        return
      }

      const eventDeleteMatch = url.pathname.match(/^\/internal\/events\/(\d+)$/)
      if (req.method === "DELETE" && eventDeleteMatch) {
        const id = Number(eventDeleteMatch[1])
        db.prepare("DELETE FROM event_registrations WHERE event_id = ?").run(id)
        db.prepare("DELETE FROM events WHERE id = ?").run(id)
        sendJson(res, 200, { success: true })
        return
      }

      const eventPublishMatch = url.pathname.match(/^\/internal\/events\/(\d+)\/publish$/)
      if (req.method === "POST" && eventPublishMatch) {
        const id = Number(eventPublishMatch[1])
        const event = db.prepare("SELECT * FROM events WHERE id = ?").get(id) as Record<string, any> | undefined
        if (!event) { sendJson(res, 404, { error: "Not found" }); return }

        const channelId = process.env.CHANNEL_CHAT_ID
        if (!channelId) { sendJson(res, 400, { error: "CHANNEL_CHAT_ID is not configured" }); return }

        if (!botInstance) { sendJson(res, 500, { error: "Bot instance not available" }); return }

        const regs = db.prepare("SELECT COUNT(*) as count FROM event_registrations WHERE event_id = ?").get(id) as { count: number }
        const spotsText = event.max_participants ? `\nМест: ${event.max_participants}` : ""
        const dateText = event.event_date ? `\n${event.event_date}` : ""
        const priceText = event.price ? `\n${event.price} ₽` : ""
        const text = `${event.title}${dateText}${priceText}\n\n${event.description}${spotsText}`

        try {
          // Get bot username for deep link
          const me = await botInstance.api.getMe()
          const botUsername = me.username
          const deepLink = `https://t.me/${botUsername}?start=event_${id}`

          let msgId: number
          const resolvedImage = await resolveImage(event.image_url);
          if (resolvedImage) {
            const sent = await botInstance.api.sendPhoto(channelId, resolvedImage, {
              caption: text,
              parse_mode: "HTML",
              reply_markup: { inline_keyboard: [[{ text: "Перейти", url: deepLink }]] },
            })
            msgId = sent.message_id
          } else {
            const sent = await botInstance.api.sendMessage(channelId, text, {
              parse_mode: "HTML",
              reply_markup: { inline_keyboard: [[{ text: "Перейти", url: deepLink }]] },
            })
            msgId = sent.message_id
          }
          const now = new Date().toISOString()
          db.prepare("UPDATE events SET status = 'published', published_at = ?, channel_message_id = ? WHERE id = ?").run(now, msgId, id)
          sendJson(res, 200, { success: true, message_id: msgId })
        } catch (err: any) {
          console.error("Failed to publish event:", err)
          sendJson(res, 500, { error: err.message || "Failed to send to channel" })
        }
        return
      }

      const eventRegsMatch = url.pathname.match(/^\/internal\/events\/(\d+)\/registrations$/)
      if (req.method === "GET" && eventRegsMatch) {
        const rows = db.prepare("SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC").all(Number(eventRegsMatch[1]))
        sendJson(res, 200, rows as JsonValue)
        return
      }

      // ── Uploads ─────────────────────────────────────────────────

      // ── YooKassa: create payment ───────────────────────────────
      if (req.method === "POST" && url.pathname === "/internal/yokassa/create-payment") {
        const body = await readBody(req)
        const { event_id, user_id, amount, description, return_url } = body as {
          event_id: number; user_id: number; amount: number; description?: string; return_url?: string
        }
        const shopId = process.env.YOKASSA_SHOP_ID
        const secretKey = process.env.YOKASSA_SECRET_KEY
        if (!shopId || !secretKey) {
          sendJson(res, 400, { error: "YOKASSA_SHOP_ID and YOKASSA_SECRET_KEY must be configured" })
          return
        }

        const idempotencyKey = crypto.randomUUID()
        const paymentBody = {
          amount: { value: String(amount) + ".00", currency: "RUB" },
          confirmation: {
            type: "redirect",
            return_url: return_url || "https://t.me",
          },
          capture: true,
          description: description || `Мероприятие #${event_id}`,
          metadata: { event_id: String(event_id), user_id: String(user_id) },
        }

        try {
          const payRes = await fetch("https://api.yookassa.ru/v3/payments", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Idempotence-Key": idempotencyKey,
              "Authorization": "Basic " + Buffer.from(`${shopId}:${secretKey}`).toString("base64"),
            },
            body: JSON.stringify(paymentBody),
          })
          const payData = await payRes.json() as Record<string, any>

          if (!payRes.ok) {
            sendJson(res, 400, { error: payData.description || "YooKassa error" })
            return
          }

          // Save payment record
          const now = new Date().toISOString()
          db.prepare(
            "INSERT INTO payments (user_id, payment_id, amount, currency, status, created_at) VALUES (?, ?, ?, 'RUB', 'pending', ?)"
          ).run(user_id, payData.id, String(amount), now)

          sendJson(res, 200, {
            success: true,
            payment_id: payData.id,
            confirmation_url: payData.confirmation?.confirmation_url,
          })
        } catch (err: any) {
          console.error("YooKassa create payment error:", err)
          sendJson(res, 500, { error: err.message || "Payment creation failed" })
        }
        return
      }

      // ── YooKassa webhook ───────────────────────────────────────
      if (req.method === "POST" && url.pathname === "/api/yokassa/webhook") {
        const body = await readBody(req)
        const event = (body as any)?.event as string | undefined
        const object = (body as any)?.object as Record<string, any> | undefined

        if (event === "payment.succeeded" && object) {
          const paymentId = object.id as string
          const metadata = object.metadata as Record<string, string> | undefined
          const now = new Date().toISOString()

          // Update payment status
          db.prepare("UPDATE payments SET status = 'confirmed', confirmed_at = ? WHERE payment_id = ?").run(now, paymentId)

          if (metadata?.event_id && metadata?.user_id) {
            const eventId = Number(metadata.event_id)
            const userId = Number(metadata.user_id)

            // Update event registration payment status
            db.prepare(
              "UPDATE event_registrations SET payment_status = 'paid', payment_id = ? WHERE event_id = ? AND user_id = ?"
            ).run(paymentId, eventId, userId)

            // Notify user about successful payment
            if (botInstance) {
              const ev = db.prepare("SELECT title FROM events WHERE id = ?").get(eventId) as { title: string } | undefined
              const text = `Оплата прошла успешно!\n\nВы записаны на мероприятие «${ev?.title || ""}».`
              try {
                await botInstance.api.sendMessage(userId, text, { parse_mode: "HTML" })
              } catch (e) {
                console.error("Failed to notify user about payment:", e)
              }
            }
          } else if (metadata?.user_id) {
            // Membership payment (not event-specific)
            const userId = Number(metadata.user_id)
            db.prepare(
              "UPDATE approved_members SET payment_status = 'paid', payment_id = ?, paid_at = ? WHERE user_id = ?"
            ).run(paymentId, now, userId)
          }
        }

        sendJson(res, 200, { success: true })
        return
      }

      // ── Uploads ─────────────────────────────────────────────────

      if (req.method === "POST" && url.pathname === "/internal/uploads") {
        const contentType = req.headers["content-type"] || ""
        const extMatch = contentType.match(/^image\/(jpeg|png|gif|webp|svg\+xml)/)
        if (!extMatch) {
          sendJson(res, 400, { error: "Unsupported image type. Use JPEG, PNG, GIF, or WebP." })
          return
        }
        const extMap: Record<string, string> = { jpeg: "jpg", png: "png", gif: "gif", webp: "webp", "svg+xml": "svg" }
        const ext = extMap[extMatch[1]] || "bin"
        const body = await readRawBody(req)
        if (body.length > 10 * 1024 * 1024) {
          sendJson(res, 400, { error: "File too large (max 10 MB)" })
          return
        }
        const filename = `${crypto.randomUUID()}.${ext}`
        const uploadsDir = getUploadsDir()
        fs.writeFileSync(path.join(uploadsDir, filename), body)
        sendJson(res, 200, { success: true, filename })
        return
      }

      const uploadServeMatch = url.pathname.match(/^\/uploads\/([a-zA-Z0-9_-]+\.[a-z]+)$/)
      if (req.method === "GET" && uploadServeMatch) {
        const filename = uploadServeMatch[1]
        const filePath = path.join(getUploadsDir(), filename)
        if (!fs.existsSync(filePath)) {
          res.statusCode = 404
          res.end("Not found")
          return
        }
        const mimeMap: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" }
        const ext = filename.split(".").pop() || ""
        res.statusCode = 200
        res.setHeader("Content-Type", mimeMap[ext] || "application/octet-stream")
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable")
        fs.createReadStream(filePath).pipe(res)
        return
      }

      sendJson(res, 404, { error: "Not found" })
    } catch (error) {
      console.error("Internal admin API error:", error)
      sendJson(res, 500, { error: "Internal server error" })
    }
  })

  server.listen(port, "0.0.0.0", () => {
    console.log(`Internal admin API listening on port ${port}`)
  })
}
