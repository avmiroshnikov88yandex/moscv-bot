// Send a Telegram message directly via Bot API
import { getBotText, ensureBotTextsTable } from "@/bot/bot-texts";

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const COMMUNITY_CHAT_LINK = process.env.COMMUNITY_CHAT_LINK || "https://t.me/+IyyJ_sWt7IRjMmQy";

async function sendTelegramMessage(
  chatId: number,
  text: string,
  replyMarkup?: object
) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
  };
  if (replyMarkup) body.reply_markup = replyMarkup;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.ok;
}

export async function notifyBot(
  action: "approve" | "reject",
  userId: number
): Promise<boolean> {
  try {
    ensureBotTextsTable();
    if (action === "approve") {
      const baseText = getBotText("notify_approved").text;
      const suffix = COMMUNITY_CHAT_LINK
        ? "\n\nНиже уже есть кнопка для входа в закрытый канал."
        : "\n\nЕсли нужен следующий шаг, бот отправит его прямо сюда.";
      const text = baseText + suffix;

      const rows = [] as Array<Array<{ text: string; url?: string; callback_data?: string }>>;
      if (COMMUNITY_CHAT_LINK) {
        rows.push([{ text: "Войти в закрытый канал", url: COMMUNITY_CHAT_LINK }]);
      }

      return await sendTelegramMessage(userId, text, {
        inline_keyboard: rows,
      });
    } else {
      const text = getBotText("notify_rejected").text;
      return await sendTelegramMessage(userId, text, {
        inline_keyboard: [
          [{ text: "Подать новую анкету", callback_data: "start_questionnaire" }],
          [{ text: "Открыть меню", callback_data: "open_menu" }],
        ],
      });
    }
  } catch {
    console.error(`Failed to notify user: ${action} for ${userId}`);
    return false;
  }
}
