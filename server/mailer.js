// ---------------------------------------------------------------------------
// Envoi réel d'e-mails (Gmail SMTP) — plus de mode démo.
//   SMTP_USER = adresse Gmail expéditrice
//   SMTP_PASS = mot de passe d'application Google (16 caractères)
// Utilisé pour : code de connexion à 6 chiffres + lien de réinitialisation.
// ---------------------------------------------------------------------------
const nodemailer = require("nodemailer");

const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const APP_URL = process.env.APP_URL || "https://ghostpass-clone.vercel.app";

let transport = null;
function getTransport() {
  if (!SMTP_USER || !SMTP_PASS) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return transport;
}

// Gabarit HTML commun (thème bleu NonoPass)
function template(subtitle, bodyHtml) {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#eef2f8;font-family:Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dbe3f0;">
<tr><td style="background:#1e3a8a;padding:22px 28px;">
  <div style="color:#ffffff;font-size:22px;font-weight:bold;letter-spacing:.5px;">Nono<span style="color:#93c5fd;">Pass</span></div>
  <div style="color:#bfdbfe;font-size:13px;margin-top:4px;">${subtitle}</div>
</td></tr>
<tr><td style="padding:30px 28px;">${bodyHtml}</td></tr>
<tr><td style="background:#f8fafc;padding:14px 28px;border-top:1px solid #e5eaf3;">
  <p style="margin:0;color:#9aa4b8;font-size:12px;">©2026 NonoPass — e-mail envoyé automatiquement pour sécuriser votre compte.</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

async function sendMail({ to, subject, text, html }) {
  const t = getTransport();
  if (!t) throw new Error("SMTP non configuré (SMTP_USER / SMTP_PASS manquants)");
  await t.sendMail({ from: `"NonoPass" <${SMTP_USER}>`, to, subject, text, html });
}

// Code de connexion à 6 chiffres (à chaque connexion)
async function sendLoginCode(to, code) {
  const body = `
    <p style="margin:0 0 4px;color:#1f2937;font-size:15px;">Bonjour,</p>
    <p style="margin:0 0 18px;color:#1f2937;font-size:15px;">Voici votre code de connexion à 6 chiffres :</p>
    <div style="text-align:center;margin:26px 0;">
      <span style="display:inline-block;background:#f1f5fb;border:1px dashed #93b0e8;border-radius:10px;padding:16px 26px;font-size:34px;font-weight:bold;letter-spacing:10px;color:#1e3a8a;">${code}</span>
    </div>
    <p style="margin:0;color:#6b7280;font-size:13px;">Ce code expire dans 5 minutes. Si vous n'êtes pas à l'origine de cette connexion, ignorez cet e-mail et changez votre mot de passe.</p>`;
  await sendMail({
    to,
    subject: `Votre code de connexion — ${code}`,
    text: `Votre code de connexion NonoPass : ${code} (valable 5 minutes).`,
    html: template("Code de sécurité", body),
  });
}

// Lien de réinitialisation du mot de passe (30 minutes)
async function sendResetLink(to, token) {
  const link = `${APP_URL}/reset-password?token=${token}`;
  const body = `
    <p style="margin:0 0 18px;color:#1f2937;font-size:15px;">Vous avez demandé la réinitialisation de votre mot de passe. Cliquez sur le bouton ci-dessous (valable 30 minutes) :</p>
    <div style="text-align:center;margin:26px 0;">
      <a href="${link}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:14px 28px;border-radius:8px;">Réinitialiser mon mot de passe</a>
    </div>
    <p style="margin:0;color:#6b7280;font-size:13px;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail — votre mot de passe reste inchangé.</p>`;
  await sendMail({
    to,
    subject: "Réinitialisez votre mot de passe NonoPass",
    text: `Réinitialisez votre mot de passe : ${link} (valable30 minutes).`,
    html: template("Mot de passe oublié", body),
  });
}

module.exports = { sendLoginCode, sendResetLink, isConfigured: () => !!getTransport() };
