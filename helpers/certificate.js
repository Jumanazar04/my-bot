const fs = require("fs");
const path = require("path");
const { PDFDocument, rgb } = require("pdf-lib");

// === Uzun matnni o'rab beruvchi funksiya ===
function wrapText(text, maxWidth, font, fontSize) {
  const words = text.split(" ");
  let lines = [];
  let currentLine = "";

  words.forEach((word) => {
    let testLine = currentLine ? currentLine + " " + word : word;
    let testWidth = font.widthOfTextAtSize(testLine, fontSize);

    if (testWidth > maxWidth) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine) lines.push(currentLine);
  return lines;
}

async function fillCertificate(fullname, article) {
  // === Sertifikat shablon (PNG) ===
  const templatePath = path.join(__dirname, "../templates/certificate.pdf");
  const templateBytes = fs.readFileSync(templatePath);

  const pdfDoc = await PDFDocument.create();
  const pageWidth = 1754;
  const pageHeight = 1240;

  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  const pngImage = await pdfDoc.embedPng(templateBytes);

  page.drawImage(pngImage, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  });

  // === Times New Roman ===
  const timesPath = path.join(__dirname, "../fonts/times.ttf");
  const timesBytes = fs.readFileSync(timesPath);
  const timesFont = await pdfDoc.embedFont(timesBytes);

  // === Sana ===
  const now = new Date();
  const formattedDate = now.toLocaleDateString("uz-UZ").replace(/\//g, ".");

  // ===============================
  // 1️⃣ FULLNAME — MARKAZGA JOYLASH
  // ===============================

  const nameFontSize = 36;
  const nameWidth = timesFont.widthOfTextAtSize(fullname, nameFontSize);

  const nameX = (pageWidth - nameWidth) / 2; // avtomatik markaz
  const nameY = 1080;

  page.drawText(fullname, {
    x: nameX,
    y: nameY,
    size: nameFontSize,
    font: timesFont,
    color: rgb(0.69, 0.29, 0.23),
  });

  // ============================================
  // 2️⃣ MAQOLA NOMI — UZUN BO'LSA O'RAB YOZISH
  // ============================================

  const articleFontSize = 26;
  const maxWidth = 1100; // maqola nomi uchun kenglik limiti
  const startX = 350;
  let articleY = 1000;

  const lines = wrapText(article, maxWidth, timesFont, articleFontSize);

  lines.forEach((line) => {
    page.drawText(line, {
      x: startX,
      y: articleY,
      size: articleFontSize,
      font: timesFont,
      color: rgb(0.04, 0.23, 0.54),
    });

    articleY -= 35; // qatorlar oralig'i
  });

  // === Date ===
  page.drawText(formattedDate, {
    x: 1030,
    y: 140,
    size: 20,
    font: timesFont,
    color: rgb(0.69, 0.29, 0.23),
  });

  // === PDF saqlash ===
  const pdfBytes = await pdfDoc.save();

  const genDir = path.join(__dirname, "../generated");
  if (!fs.existsSync(genDir)) fs.mkdirSync(genDir);

  const outputPath = path.join(genDir, `cert-${Date.now()}.pdf`);
  fs.writeFileSync(outputPath, pdfBytes);

  return outputPath;
}

module.exports = { fillCertificate };
