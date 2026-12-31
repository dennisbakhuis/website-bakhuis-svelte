/**
 * The mail catcher of the journey stack (Mailpit's REST API): wait for a mail, take the
 * link out of it, and prove that nothing was addressed to a real person.
 */

const MAILPIT_URL = process.env.JOURNEY_MAILPIT_URL ?? 'http://localhost:8525';
const SITE_URL = process.env.JOURNEY_SITE_URL ?? 'http://localhost:4500';

export interface MailAddress {
  Name: string;
  Address: string;
}

export interface MailSummary {
  ID: string;
  Subject: string;
  From: MailAddress;
  To: MailAddress[];
  Cc: MailAddress[] | null;
  Bcc: MailAddress[] | null;
  Created: string;
}

export interface Mail extends MailSummary {
  Text: string;
  HTML: string;
  ReplyTo: MailAddress[] | null;
}

export interface WaitForMailOptions {
  to: string;
  subject?: string | RegExp;
  /** Ignore older mail. Take it just before the action that sends. */
  since: Date;
  timeoutMs?: number;
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${MAILPIT_URL}${path}`, init);
  if (!response.ok) {
    throw new Error(`Mailpit ${init.method ?? 'GET'} ${path} answered ${response.status}`);
  }
  return response;
}

/** Every mail caught in this run, newest first. */
export async function allMail(): Promise<MailSummary[]> {
  const found: MailSummary[] = [];
  for (;;) {
    const page = (await (await api(`/api/v1/messages?limit=200&start=${found.length}`)).json()) as {
      messages: MailSummary[];
      total: number;
    };
    found.push(...page.messages);
    if (!page.messages.length || found.length >= page.total) return found;
  }
}

/** The newest mail to `to` since `since`; polls until it arrives or the time is up. */
export async function waitForMail(options: WaitForMailOptions): Promise<Mail> {
  const { to, subject, since, timeoutMs = 15_000 } = options;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const match = (await allMail()).find(
      (mail) =>
        mail.To.some((address) => address.Address.toLowerCase() === to.toLowerCase()) &&
        new Date(mail.Created).getTime() >= since.getTime() &&
        (subject === undefined ||
          (subject instanceof RegExp
            ? subject.test(mail.Subject)
            : mail.Subject.includes(subject))),
    );
    if (match) return (await (await api(`/api/v1/message/${match.ID}`)).json()) as Mail;
    if (Date.now() > deadline) {
      throw new Error(`no mail to ${to}${subject ? ` about ${subject}` : ''} in ${timeoutMs} ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** The first link in the mail that matches; throws when it leaves the site under test. */
export function extractLink(mail: Mail, pattern: RegExp): string {
  const links = [...mail.Text.matchAll(/https?:\/\/[^\s)>"']+/g)].map((match) => match[0]);
  const link = links.find((url) => pattern.test(url));
  if (!link) throw new Error(`no link matching ${pattern} in "${mail.Subject}"`);
  if (new URL(link).origin !== new URL(SITE_URL).origin) {
    throw new Error(`the link in "${mail.Subject}" points at ${new URL(link).origin}`);
  }
  return link;
}

/** Throws when any mail of this run went to an address outside example.org. */
export async function assertOnlyTestAddresses(): Promise<number> {
  const mails = await allMail();
  for (const mail of mails) {
    for (const { Address } of [...mail.To, ...(mail.Cc ?? []), ...(mail.Bcc ?? [])]) {
      if (!Address.toLowerCase().endsWith('@example.org')) {
        throw new Error(`"${mail.Subject}" is addressed to someone outside example.org`);
      }
    }
  }
  return mails.length;
}

/** Empty the mail catcher, at the start of a run. */
export async function deleteAllMail(): Promise<void> {
  await api('/api/v1/messages', { method: 'DELETE' });
}
