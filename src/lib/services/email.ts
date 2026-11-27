import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { IS_PROD } from "@/lib/env";
import { logger } from "@/lib/logger";

export function emailConfigured() {
  return !!process.env.SMTP_HOST;
}

let transport: Transporter | null = null;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Envia e-mail via SMTP. Sem SMTP configurado: em desenvolvimento registra no console; em produção registra um aviso. */
export async function sendEmail(to: string, subject: string, text: string, link?: { url: string; label: string }) {
  if (!emailConfigured()) {
    if (!IS_PROD) console.info(`\n[e-mail de desenvolvimento] Para: ${to}\nAssunto: ${subject}\n${text}${link ? `\n${link.label}: ${link.url}` : ""}\n`);
    else logger.warn("email_not_configured", { subject });
    return false;
  }
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#2a1e17">
    <h2 style="color:#b3202c;font-family:Georgia,serif">Vila Fratelli</h2>
    ${text.split("\n").map((l) => `<p style="margin:0 0 8px">${escapeHtml(l)}</p>`).join("")}
    ${link ? `<p style="margin:24px 0"><a href="${escapeHtml(link.url)}" style="background:#b3202c;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">${escapeHtml(link.label)}</a></p>` : ""}
  </div>`;
  try {
    await transport.sendMail({ from: process.env.SMTP_FROM ?? process.env.SMTP_USER, to, subject, text: link ? `${text}\n\n${link.url}` : text, html });
    return true;
  } catch (error) {
    logger.error("email_failed", { error, subject });
    return false;
  }
}
