const TelegramBot = require("node-telegram-bot-api");
const fs = require("fs");
const path = require("path");
const { fillCertificate } = require("./helpers/certificate");

const token = "8236832488:AAEoKuaKrUynKj8kpB7HucNofQzYitGyzS0"; // o'zingizning bot tokeningizni kiriting
const bot = new TelegramBot(token, { polling: true });

let users = {};

const db = JSON.parse(fs.readFileSync("./db.json", "utf-8"));

// === Helper: log save ===
function addLog(user, fullname, article, filePath) {
  db.logs.push({
    user,
    fullname,
    article,
    file: filePath,
    date: new Date().toISOString(),
  });

  fs.writeFileSync("./db.json", JSON.stringify(db, null, 2));
}

// === START ===
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;

  bot.sendMessage(
    chatId,
    "Assalomu alaykum! Sertifikat olish uchun variantni tanlang:",
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: "📄 Sertifikat olish", callback_data: "get_certificate" }],
          [{ text: "ℹ️ Yordam", callback_data: "help" }],
        ],
      },
    }
  );
});

// === Inline tugmalar ===
bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;

  if (query.data === "help") {
    return bot.sendMessage(chatId, "Bot yordamida siz avtomatik sertifikat olishingiz mumkin.");
  }

  if (query.data === "get_certificate") {
    users[chatId] = { step: "fullname" };
    return bot.sendMessage(chatId, "To‘liq ismingizni kiriting:");
  }

  if (query.data === "admin_panel") {
    return sendAdminMenu(chatId);
  }

  if (query.data === "list_users") {
    let text = "📋 Sertifikat olganlar ro‘yxati:\n\n";

    db.logs.forEach((l, i) => {
      text += `${i + 1}. ${l.fullname}\n📄 ${l.article}\n🕒 ${l.date}\n\n`;
    });

    if (db.logs.length === 0) text = "Hali hech kim sertifikat olmagan.";

    return bot.sendMessage(chatId, text);
  }
});

// === Admin panel ===
bot.onText(/\/admin/, (msg) => {
  const chatId = msg.chat.id;

  if (!db.admins.includes(String(chatId))) {
    return bot.sendMessage(chatId, "⛔ Siz admin emassiz.");
  }

  sendAdminMenu(chatId);
});

function sendAdminMenu(chatId) {
  bot.sendMessage(chatId, "🔐 Admin panel:", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "📋 Sertifikat olganlar ro‘yxati", callback_data: "list_users" }],
        [{ text: "⬅️ Chiqish", callback_data: "help" }],
      ],
    },
  });
}

// === User input bosqichlari ===
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (!users[chatId]) return;

  const step = users[chatId].step;

  // 1) Foydalanuvchi ism kiritmoqda
  if (step === "fullname") {
    users[chatId].fullname = text;
    users[chatId].step = "article";

    return bot.sendMessage(chatId, "Maqola/loyiha nomini kiriting:");
  }

  // 2) Maqola nomi kiritilganda — PDF yaratamiz
  if (step === "article") {
    users[chatId].article = text;

    bot.sendMessage(chatId, "⏳ Sertifikat tayyorlanmoqda...");

    try {
    const docFile = await fillCertificate(
      users[chatId].fullname,
      users[chatId].article
    );

    await bot.sendDocument(chatId, docFile, {
      caption: "🎉 Mana sizning Word formatdagi sertifikatingiz.",
    });

      // === logga yozib qo‘yish
      addLog(
        chatId,
        users[chatId].fullname,
        users[chatId].article,
        filePath
      );
    } catch (err) {
      console.error("Xatolik:", err);
      bot.sendMessage(chatId, "Xatolik yuz berdi, qayta urinib ko‘ring.");
    }

    delete users[chatId];
  }
});
