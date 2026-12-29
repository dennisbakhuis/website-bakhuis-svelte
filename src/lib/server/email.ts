import nodemailer, { type Transporter } from 'nodemailer';
import {
  SMTP_FROM_EMAIL,
  SMTP_HOST,
  SMTP_PASSWORD,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_TO_EMAIL,
  SMTP_USERNAME,
} from '$app/env/private';
import type { ContactFormData } from '#lib/forms/contact-schema.js';

export function sanitizeHeader(value: string): string {
  return value
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .slice(0, 200);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SINGLE_MAILBOX_REGEX = /^[^\s,;<>"'()[\]\\]+@[^\s,;<>"'()[\]\\]+\.[^\s,;<>"'()[\]\\]+$/;

export function singleAddressOrThrow(raw: string): string {
  if (!SINGLE_MAILBOX_REGEX.test(raw)) {
    throw new Error('reply-to must be a single address');
  }
  return raw;
}

function requiredAddress(name: string, raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** True for a mail server on this machine, where the traffic never leaves it. */
function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host);
}

let cachedTransport: Transporter | null = null;

function getTransport(): Transporter {
  if (cachedTransport) return cachedTransport;
  const secure = (SMTP_SECURE ?? 'false') === 'true';
  const hasAuth = !!SMTP_USERNAME;
  const host = SMTP_HOST ?? 'localhost';
  cachedTransport = nodemailer.createTransport({
    host,
    port: parseInt(SMTP_PORT ?? '1325', 10),
    secure,
    // A login is never sent over an unencrypted connection to another machine.
    requireTLS: secure || (hasAuth && !isLocalHost(host)),
    auth: hasAuth ? { user: SMTP_USERNAME, pass: SMTP_PASSWORD } : undefined,
    pool: true,
    maxConnections: 3,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return cachedTransport;
}

export function formatTimestamp(dt: Date): string {
  return dt.toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Amsterdam',
  });
}

export async function sendContactEmail(data: ContactFormData): Promise<void> {
  const fromEmail = requiredAddress('SMTP_FROM_EMAIL', SMTP_FROM_EMAIL);
  const toEmail = requiredAddress('SMTP_TO_EMAIL', SMTP_TO_EMAIL);
  const transport = getTransport();
  const safeReplyTo = singleAddressOrThrow(sanitizeHeader(data.email));
  const safeName = sanitizeHeader(data.name);
  const timestamp = formatTimestamp(new Date());

  const textBody = `New message via the contact form

Received: ${timestamp}

Name: ${safeName}
E-mail: ${safeReplyTo}

Message:
${data.message}`;

  const htmlBody = `<html><body>
  <h2>New message via the contact form</h2>
  <p><em>Received: ${escapeHtml(timestamp)}</em></p>
  <p><strong>Name:</strong> ${escapeHtml(safeName)}</p>
  <p><strong>E-mail:</strong> ${escapeHtml(safeReplyTo)}</p>
  <h3>Message</h3>
  <p>${escapeHtml(data.message).replace(/\n/g, '<br>')}</p>
</body></html>`;

  await transport.sendMail({
    from: fromEmail,
    to: toEmail,
    replyTo: safeReplyTo,
    subject: `dennisbakhuis.nl: message from ${safeName}`,
    text: textBody,
    html: htmlBody,
  });
}

export function resetTransportForTests(): void {
  cachedTransport = null;
}
