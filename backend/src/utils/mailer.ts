import nodemailer from 'nodemailer';
import { env } from '../config/env';

interface PasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: PasswordResetEmailInput): Promise<{ delivered: boolean }> {
  if (!env.SMTP_HOST) {
    console.info(`[mailer] SMTP não configurado. Link de redefinição para ${to}: ${resetUrl}`);
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });

  const safeName = name.trim() || 'usuário';

  await transporter.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Redefinição de senha — KeyBJJ',
    text: `Olá, ${safeName}.\n\nRecebemos uma solicitação para redefinir sua senha.\nAcesse o link abaixo (válido por tempo limitado):\n${resetUrl}\n\nSe você não solicitou, ignore este e-mail.`,
    html: `<p>Olá, ${safeName}.</p><p>Recebemos uma solicitação para redefinir sua senha.</p><p><a href="${resetUrl}">Redefinir minha senha</a></p><p>Se você não solicitou, ignore este e-mail.</p>`,
  });

  return { delivered: true };
}
