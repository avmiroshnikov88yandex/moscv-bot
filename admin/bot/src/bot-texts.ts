import { getDb } from "./db.js";

export interface BotTextEntry {
  key: string;
  label: string;
  group: string;
  text: string;
  image_url: string | null;
  updated_at: string;
}

export const BOT_TEXT_DEFAULTS: Record<string, { label: string; group: string; text: string }> = {
  welcome: {
    label: "Приветствие",
    group: "Главный экран",
    text:
      "Привет! Рады, что вы здесь и рассматриваете возможность стать частью МОСК.\n" +
      "МОСК – это сообщество, в котором формируется современная культурная среда и круг людей, которые её создают. \n" +
      "Это не просто события и не просто чат. Это пространство встреч, где возникает новый опыт, диалог и связи. \n" +
      "Чтобы познакомиться ближе, заполните короткую анкету ниже – это поможет нам лучше понять вас и предложить подходящий формат участия.",
  },
  q_step1_title: { label: "Шаг 1 — заголовок", group: "Анкета", text: "Ваши имя и фамилия" },
  q_step1_hint: { label: "Шаг 1 — подсказка", group: "Анкета", text: "\n" },
  q_step2_title: { label: "Шаг 2 — заголовок", group: "Анкета", text: "Ваш телефон" },
  q_step2_hint: { label: "Шаг 2 — подсказка", group: "Анкета", text: "Воспользуйтесь кнопкой \"поделиться контактом\"" },
  q_step3_title: { label: "Шаг 3 — заголовок", group: "Анкета", text: "Ваша почта" },
  q_step3_hint: { label: "Шаг 3 — подсказка", group: "Анкета", text: "Нужен актуальный email для связи" },
  q_step4_title: { label: "Шаг 4 — заголовок", group: "Анкета", text: "Название бренда / сфера деятельности" },
  q_step4_hint: { label: "Шаг 4 — подсказка", group: "Анкета", text: "\n" },
  q_step5_title: { label: "Шаг 5 — заголовок", group: "Анкета", text: "Ссылка на ваш инстаграм" },
  q_step5_hint: { label: "Шаг 5 — подсказка", group: "Анкета", text: "\n" },
  q_step6_title: { label: "Шаг 6 — заголовок", group: "Анкета", text: "Расскажите о себе и укажите ваш аккаунт в Telegram" },
  q_step6_hint: { label: "Шаг 6 — подсказка", group: "Анкета", text: "\n" },
  q_submitted: {
    label: "Анкета отправлена",
    group: "Анкета",
    text:
      "Спасибо за ответы.\n" +
      "Мы внимательно изучим вашу анкету и свяжемся с вами в ближайшее время.",
  },
  q_already_pending: {
    label: "Уже на рассмотрении",
    group: "Анкета",
    text: "Ваша анкета уже на рассмотрении. Как только команда примет решение, бот сразу напишет сюда.",
  },
  q_cancelled: {
    label: "Анкета отменена",
    group: "Анкета",
    text: "Анкета остановлена. Когда будете готовы, можно начать заново из главного меню.",
  },
  notify_approved: {
    label: "Уведомление: одобрена",
    group: "Уведомления",
    text:
      "Добро пожаловать в МОСК!\n" +
      "Мы внимательно изучили вашу анкету и рады пригласить вас в закрытый чат сообщества.\n" +
      "МОСК – о людях и для людей.\n" +
      "Это пространство, где формируется современная культурная среда круг тех, кто её создаёт.\n" +
      "Мы формируем программу культурного опыта – через встречи, события и форматы клуба, где соединяются разные сферы:\n" +
      "искусство, литература, театр, мода и городская жизнь.\n" +
      "Закрытый чат – это точка входа в сообщество.\n" +
      "Здесь мы делимся анонсами, собираем на события и даём доступ к актуальной информации о клубе раньше остальных.",
  },
  notify_rejected: {
    label: "Уведомление: отклонена",
    group: "Уведомления",
    text:
      "Спасибо за ваш интерес к МОСК и за заполненную анкету. \n" +
      "МОСК пользуется популярностью, и мы получаем большое количество запросов на вступление. К сожалению, не все можем удовлетворить, поскольку количество мест в сообществе ограничено. Мы уделяем внимание каждому мемберу и бережно сохраняем камерность клуба. \n" +
      "На данном этапе мы не сможем пригласить вас в закрытый чат, но добавили вас в лист ожидания. \n" +
      "Мы вернёмся к вашей заявке, как только появятся свободные места.",
  },
};

/** Ensure the bot_texts table exists and reset any emoji-containing texts to defaults */
export function ensureBotTextsTable() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS bot_texts (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      grp TEXT NOT NULL DEFAULT '',
      text TEXT NOT NULL,
      image_url TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  // Reset any texts that contain emoji to their current defaults
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F000}-\u{1F02F}\u{1F0A0}-\u{1F0FF}\u{2300}-\u{23FF}]/u;
  const now = new Date().toISOString();
  for (const [key, def] of Object.entries(BOT_TEXT_DEFAULTS)) {
    const row = db.prepare("SELECT text FROM bot_texts WHERE key = ?").get(key) as { text: string } | undefined;
    if (row && emojiRegex.test(row.text)) {
      db.prepare("UPDATE bot_texts SET text = ?, updated_at = ? WHERE key = ?").run(def.text, now, key);
      console.log(`Reset emoji text for key: ${key}`);
    }
  }
}

/** Get a single bot text by key, falling back to default */
export function getBotText(key: string): { text: string; image_url: string | null } {
  const db = getDb();
  const row = db.prepare("SELECT text, image_url FROM bot_texts WHERE key = ?").get(key) as
    | { text: string; image_url: string | null }
    | undefined;

  if (row) return row;

  const def = BOT_TEXT_DEFAULTS[key];
  return { text: def?.text ?? "", image_url: null };
}

/** Get all bot texts (merged with defaults) */
export function getAllBotTexts(): BotTextEntry[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM bot_texts").all() as Array<{
    key: string;
    label: string;
    grp: string;
    text: string;
    image_url: string | null;
    updated_at: string;
  }>;

  const saved = new Map(rows.map((r) => [r.key, r]));
  const result: BotTextEntry[] = [];

  for (const [key, def] of Object.entries(BOT_TEXT_DEFAULTS)) {
    const s = saved.get(key);
    result.push({
      key,
      label: def.label,
      group: def.group,
      text: s?.text ?? def.text,
      image_url: s?.image_url ?? null,
      updated_at: s?.updated_at ?? "",
    });
  }

  return result;
}

/** Upsert a bot text */
export function saveBotText(key: string, text: string, imageUrl: string | null) {
  const def = BOT_TEXT_DEFAULTS[key];
  if (!def) return;

  const db = getDb();
  db.prepare(
    `INSERT INTO bot_texts (key, label, grp, text, image_url, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET text = excluded.text, image_url = excluded.image_url, updated_at = excluded.updated_at`
  ).run(key, def.label, def.group, text, imageUrl || null, new Date().toISOString());
}
