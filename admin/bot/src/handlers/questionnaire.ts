import { InlineKeyboard, Keyboard } from "grammy";
import { getDb } from "../db.js";
import { getBotText, ensureBotTextsTable } from "../bot-texts.js";
import type {
  BotConversation,
  BotConversationContext,
} from "../index.js";
import { MENU_LABEL } from "./start.js";

const TOTAL_STEPS = 6;
const CANCEL_LABEL = "Отменить";
const RESTART_LABEL = "Заполнить заново";

type ApplicationDraft = {
  fullName: string;
  phone: string;
  email: string;
  brand: string;
  instagram: string;
  about: string;
};

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
}

function isCancelInput(text?: string) {
  const value = normalizeText(text ?? "").toLowerCase();
  return (
    value === CANCEL_LABEL.toLowerCase() ||
    value === "/cancel" ||
    value === "/menu" ||
    value === MENU_LABEL.toLowerCase()
  );
}

function isRestartInput(text?: string) {
  return normalizeText(text ?? "").toLowerCase() === RESTART_LABEL.toLowerCase();
}

function buildStepText(step: number, title: string, hint: string) {
  return (
    "<b>Анкета МОСК</b>\n" +
    `<b>Шаг ${step}/${TOTAL_STEPS}</b>\n\n` +
    `<b>${title}</b>\n` +
    hint
  );
}

function getCancelKeyboard() {
  return new Keyboard().text(CANCEL_LABEL).resized().oneTime();
}

function getContactKeyboard() {
  return new Keyboard()
    .requestContact("Поделиться контактом")
    .row()
    .text(CANCEL_LABEL)
    .resized()
    .oneTime();
}

function getReviewKeyboard() {
  return new InlineKeyboard()
    .text("Отправить", "questionnaire:submit")
    .row()
    .text("Заполнить заново", "questionnaire:restart")
    .text("Отменить", "questionnaire:cancel");
}

async function cancelConversation(ctx: BotConversationContext) {
  await ctx.reply(getBotText("q_cancelled").text, {
    reply_markup: { remove_keyboard: true },
  });
}

async function askTextStep(
  conversation: BotConversation,
  ctx: BotConversationContext,
  step: number,
  title: string,
  hint: string,
  validate: (value: string) => string | null,
  replyMarkup?: Keyboard | { remove_keyboard: true }
) {
  await ctx.reply(buildStepText(step, title, hint), {
    parse_mode: "HTML",
    reply_markup: replyMarkup ?? getCancelKeyboard(),
  });

  while (true) {
    const answerCtx = (await conversation.wait()) as BotConversationContext;

    if (answerCtx.callbackQuery) {
      await answerCtx.answerCallbackQuery({
        text: "Ответьте сообщением ниже.",
        show_alert: false,
      });
      continue;
    }

    const text = answerCtx.message?.text;
    if (isCancelInput(text)) {
      await cancelConversation(answerCtx);
      return null;
    }

    const value = normalizeText(text ?? "");
    if (!value) {
      await answerCtx.reply("Нужен текстовый ответ, чтобы продолжить.");
      continue;
    }

    const error = validate(value);
    if (error) {
      await answerCtx.reply(error, { parse_mode: "HTML" });
      continue;
    }

    return { value, ctx: answerCtx };
  }
}

async function askPhoneStep(
  conversation: BotConversation,
  ctx: BotConversationContext,
  userId: number
) {
  await ctx.reply(
    buildStepText(
      2,
      getBotText("q_step2_title").text,
      getBotText("q_step2_hint").text,
    ),
    {
      parse_mode: "HTML",
      reply_markup: getContactKeyboard(),
    }
  );

  while (true) {
    const answerCtx = (await conversation.wait()) as BotConversationContext;

    if (answerCtx.callbackQuery) {
      await answerCtx.answerCallbackQuery({
        text: "Отправьте контакт или напишите номер сообщением.",
        show_alert: false,
      });
      continue;
    }

    const text = answerCtx.message?.text;
    if (isCancelInput(text)) {
      await cancelConversation(answerCtx);
      return null;
    }

    const contact = answerCtx.message?.contact;
    if (contact) {
      if (contact.user_id && contact.user_id !== userId) {
        await answerCtx.reply("Пожалуйста, отправьте свой контакт или введите номер вручную.");
        continue;
      }

      return {
        value: normalizeText(contact.phone_number),
        ctx: answerCtx,
      };
    }

    const phone = normalizeText(text ?? "");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      await answerCtx.reply(
        "Похоже, номер указан не полностью. Отправьте корректный телефон или нажмите кнопку контакта."
      );
      continue;
    }

    return { value: phone, ctx: answerCtx };
  }
}

async function reviewApplication(
  conversation: BotConversation,
  ctx: BotConversationContext,
  draft: ApplicationDraft
) {
  const summary =
    "<b>Проверьте анкету перед отправкой</b>\n\n" +
    `<b>Имя:</b> ${escapeHtml(draft.fullName)}\n` +
    `<b>Телефон:</b> ${escapeHtml(draft.phone)}\n` +
    `<b>Email:</b> ${escapeHtml(draft.email)}\n` +
    `<b>Сфера / бренд:</b> ${escapeHtml(draft.brand)}\n` +
    `<b>Соцсеть:</b> ${escapeHtml(draft.instagram)}\n` +
    `<b>О себе:</b> ${escapeHtml(draft.about)}`;

  await ctx.reply(summary, {
    parse_mode: "HTML",
    reply_markup: getReviewKeyboard(),
  });

  while (true) {
    const answerCtx = (await conversation.wait()) as BotConversationContext;
    const action = answerCtx.callbackQuery?.data;

    if (action === "questionnaire:submit") {
      await answerCtx.answerCallbackQuery({ text: "Анкета отправляется" });
      return "submit" as const;
    }

    if (action === "questionnaire:restart") {
      await answerCtx.answerCallbackQuery({ text: "Начинаем заново" });
      return "restart" as const;
    }

    if (action === "questionnaire:cancel") {
      await answerCtx.answerCallbackQuery({ text: "Анкета отменена" });
      await cancelConversation(answerCtx);
      return "cancel" as const;
    }

    if (answerCtx.callbackQuery) {
      await answerCtx.answerCallbackQuery({
        text: "Используйте кнопки под анкетой.",
        show_alert: false,
      });
      continue;
    }

    if (isCancelInput(answerCtx.message?.text)) {
      await cancelConversation(answerCtx);
      return "cancel" as const;
    }

    if (isRestartInput(answerCtx.message?.text)) {
      return "restart" as const;
    }

    await answerCtx.reply("Используйте кнопки под карточкой анкеты, чтобы продолжить.");
  }
}

export async function questionnaireConversation(
  conversation: BotConversation,
  ctx: BotConversationContext
) {
  ensureBotTextsTable();
  const userId = ctx.from?.id;
  if (!userId) {
    return;
  }

  const db = getDb();
  const existing = db
    .prepare(
      "SELECT status FROM applications WHERE user_id = ? ORDER BY id DESC LIMIT 1"
    )
    .get(userId) as { status: string } | undefined;

  if (existing?.status === "pending") {
    await ctx.reply(getBotText("q_already_pending").text, {
      reply_markup: { remove_keyboard: true },
    });
    return;
  }

  while (true) {
    const nameStep = await askTextStep(
      conversation,
      ctx,
      1,
      getBotText("q_step1_title").text,
      getBotText("q_step1_hint").text,
      (value) =>
        value.length < 3 ? "Укажите имя чуть подробнее: минимум 3 символа." : null
    );
    if (!nameStep) return;

    const phoneStep = await askPhoneStep(conversation, nameStep.ctx, userId);
    if (!phoneStep) return;

    const emailStep = await askTextStep(
      conversation,
      phoneStep.ctx,
      3,
      getBotText("q_step3_title").text,
      getBotText("q_step3_hint").text,
      (value) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
          ? null
          : "Проверьте email: нужен формат вида <b>name@example.com</b>.",
      { remove_keyboard: true }
    );
    if (!emailStep) return;

    const brandStep = await askTextStep(
      conversation,
      emailStep.ctx,
      4,
      getBotText("q_step4_title").text,
      getBotText("q_step4_hint").text,
      (value) =>
        value.length < 2 ? "Добавьте чуть больше деталей о сфере или проекте." : null
    );
    if (!brandStep) return;

    const instagramStep = await askTextStep(
      conversation,
      brandStep.ctx,
      5,
      getBotText("q_step5_title").text,
      getBotText("q_step5_hint").text,
      (value) =>
        value.length < 2 ? "Добавьте ссылку или @username, чтобы команда могла познакомиться ближе." : null
    );
    if (!instagramStep) return;

    const aboutStep = await askTextStep(
      conversation,
      instagramStep.ctx,
      6,
      getBotText("q_step6_title").text,
      getBotText("q_step6_hint").text,
      (value) =>
        value.length < 15
          ? "Сделайте ответ чуть содержательнее: хотя бы 15 символов."
          : null
    );
    if (!aboutStep) return;

    const draft: ApplicationDraft = {
      fullName: nameStep.value,
      phone: phoneStep.value,
      email: emailStep.value,
      brand: brandStep.value,
      instagram: instagramStep.value,
      about: aboutStep.value,
    };

    const action = await reviewApplication(conversation, aboutStep.ctx, draft);
    if (action === "cancel") {
      return;
    }

    if (action === "restart") {
      await aboutStep.ctx.reply("Хорошо, собираем анкету заново.", {
        reply_markup: { remove_keyboard: true },
      });
      continue;
    }

    db.prepare(
      `INSERT INTO applications
       (user_id, username, full_name, phone, email, brand, instagram, about, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    ).run(
      userId,
      ctx.from?.username ?? null,
      draft.fullName,
      draft.phone,
      draft.email,
      draft.brand,
      draft.instagram,
      draft.about,
      new Date().toISOString()
    );

    await aboutStep.ctx.reply(
      getBotText("q_submitted").text,
      {
        parse_mode: "HTML",
        reply_markup: { remove_keyboard: true },
      }
    );
    return;
  }
}
