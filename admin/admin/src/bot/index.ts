import { Bot, session, type Context, type SessionFlavor } from "grammy";
import {
  type Conversation,
  type ConversationFlavor,
  conversations,
  createConversation,
} from "@grammyjs/conversations";
import {
  APPLY_LABEL,
  MENU_LABEL,
  handleMenu,
  handleStart,
} from "./handlers/start";
import { questionnaireConversation } from "./handlers/questionnaire";
import { getDb } from "./db";
import { startInternalApiServer } from "./internal-api";
import { setBotInstance } from "./internal-api";

// ── Types ───────────────────────────────────────────────────────────
export interface SessionData {}

export type BotConversationContext = Context & SessionFlavor<SessionData>;
export type BotContext = ConversationFlavor<BotConversationContext>;
export type BotConversation = Conversation<BotContext, BotConversationContext>;

// ── Main ────────────────────────────────────────────────────────────
async function main() {
  const token = process.env.BOT_TOKEN;
  if (!token) {
    console.error("BOT_TOKEN is not set");
    process.exit(1);
  }

  // Optional proxy support (for local dev behind a firewall)
  const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  let clientOptions: Record<string, any> | undefined;

  if (proxyUrl) {
    // Grammy uses node-fetch internally. node-fetch supports an `agent` option.
    // We pass it via baseFetchConfig so every grammy request goes through the proxy.
    const { HttpsProxyAgent } = await import("https-proxy-agent");
    const agent = new HttpsProxyAgent(proxyUrl);
    clientOptions = {
      baseFetchConfig: { agent },
    };
    console.log(`Proxy configured: ${proxyUrl}`);
  }

  // Init SQLite
  getDb();
  startInternalApiServer();

  const bot = new Bot<BotContext>(token, {
    client: clientOptions,
  });

  setBotInstance(bot);

  bot.use(
    session({
      initial: (): SessionData => ({}),
    })
  );
  bot.use(conversations());
  bot.use(createConversation(questionnaireConversation));

  bot.command("start", handleStart);

  bot.hears(APPLY_LABEL, async (ctx) => {
    await ctx.conversation.enter("questionnaireConversation");
  });
  bot.hears(MENU_LABEL, handleMenu);

  bot.callbackQuery("start_questionnaire", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter("questionnaireConversation");
  });

  bot.callbackQuery("open_menu", async (ctx) => {
    await ctx.answerCallbackQuery();
    await handleMenu(ctx);
  });

  // Event registration callback: event_reg_<id> (legacy, for old published messages)
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    const match = data.match(/^event_reg_(\d+)$/);
    if (!match) return;

    const eventId = Number(match[1]);
    const userId = ctx.from.id;

    // Redirect user to the bot's deep-link for the event
    await ctx.answerCallbackQuery({
      text: "Нажмите «Записаться», чтобы перейти к оплате мероприятия.",
      show_alert: true,
    });
  });

  bot.catch((err) => {
    console.error("Bot error:", err.message);
  });

  try {
    await bot.api.setMyCommands([
      { command: "start", description: "Главный экран" },
    ]);
  } catch (err) {
    console.error("Failed to register bot commands:", err);
  }

  await bot.start({
    drop_pending_updates: true,
    onStart: (info) => {
      console.log(`Bot @${info.username} started (polling)`);
    },
  });
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
