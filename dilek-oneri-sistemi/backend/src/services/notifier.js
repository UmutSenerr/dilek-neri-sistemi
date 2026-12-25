const nodemailer = require('nodemailer');
const config = require('../config');

let transport = null;
if (config.smtp) transport = nodemailer.createTransport(config.smtp);

// Bildirim göndermek istek-yanıt süresini yavaşlatmasın diye arka planda çalışır.
// SMTP ayarı yoksa bildirim konsola yazılır (geliştirme ortamı).
function notify({ to, subject, text }) {
  setImmediate(async () => {
    try {
      if (transport) {
        await transport.sendMail({ from: config.smtp.from, to, subject, text });
      } else if (config.env !== 'test') {
        console.log(`[bildirim] -> ${to}\n  ${subject}\n  ${text.replace(/\n/g, '\n  ')}`);
      }
    } catch (err) {
      console.error('[bildirim hatası]', err.message);
    }
  });
}

module.exports = { notify };
