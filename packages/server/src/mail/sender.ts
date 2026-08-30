import { randomBytes } from 'node:crypto';
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { JsonState } from '../state/jsonState.ts';

const ConfigSchema = z.object({
  address: z.string().nullable(),
  appPassword: z.string().nullable(),
});
type Config = z.infer<typeof ConfigSchema>;

/**
 * Platform Gmail sender for mortgage requests. The admin provides a Gmail
 * address + app password. Emails are sent FROM the platform account with
 * Reply-To set to the applicant — i.e. on the buyer's behalf. Credentials are
 * stored mode-600 on the volume; never exposed over HTTP.
 */
export class MailSender {
  private readonly state: JsonState<typeof ConfigSchema>;
  private current: Config;

  constructor(stateDir: string) {
    this.state = new JsonState(stateDir, 'mail-sender', ConfigSchema, {
      address: null,
      appPassword: null,
    });
    this.current = this.state.load();
  }

  configured(): boolean {
    return this.current.address !== null && this.current.appPassword !== null;
  }

  address(): string | null {
    return this.current.address;
  }

  async configure(address: string, appPassword: string): Promise<boolean> {
    const ok = await verify(address, appPassword);
    if (ok) {
      this.current = { address, appPassword };
      this.state.save(this.current);
    }
    return ok;
  }

  async send(opts: {
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    attachments?: { filename: string; path: string }[];
  }): Promise<void> {
    if (!this.current.address || !this.current.appPassword) throw new Error('mail not configured');
    const transport = transportFor(this.current.address, this.current.appPassword);
    await transport.sendMail({
      from: this.current.address,
      to: opts.to,
      replyTo: opts.replyTo,
      subject: opts.subject,
      text: opts.text,
      attachments: opts.attachments,
    });
  }

  /**
   * Prove send-on-behalf works end to end: send a one-time coded email FROM the
   * platform (Reply-To the user, i.e. on their behalf) TO the platform's own
   * inbox, then confirm via IMAP that it actually arrived by matching the code
   * in the subject. The random code makes the match unambiguous — no false
   * positives from unrelated mail, and concurrent checks never collide.
   */
  async verifyDelegation(userEmail: string): Promise<boolean> {
    const address = this.current.address;
    const appPassword = this.current.appPassword;
    if (!address || !appPassword) return false;
    const code = `DL-${randomBytes(8).toString('hex')}`;
    const subject = `DealLens delegation verification [${code}]`;

    try {
      await this.send({
        to: address, // the platform's own inbox
        replyTo: userEmail, // on the buyer's behalf
        subject,
        text: `Verifying that DealLens may email banks on behalf of ${userEmail}. Code: ${code}`,
      });
    } catch {
      return false;
    }

    const client = new ImapFlow({
      host: 'imap.gmail.com',
      port: 993,
      secure: true,
      auth: { user: address, pass: appPassword },
      logger: false,
    });
    try {
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      try {
        // Poll a few times so the just-sent message has time to be delivered.
        for (let attempt = 0; attempt < 8; attempt++) {
          const uids = await client.search({ header: { subject: code } }, { uid: true });
          if (Array.isArray(uids) && uids.length > 0) return true;
          await new Promise((r) => setTimeout(r, 2000));
        }
        return false;
      } finally {
        lock.release();
      }
    } catch {
      return false;
    } finally {
      await client.logout().catch(() => {});
    }
  }
}

function transportFor(address: string, appPassword: string) {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: address, pass: appPassword },
  });
}

async function verify(address: string, appPassword: string): Promise<boolean> {
  try {
    await transportFor(address, appPassword).verify();
    return true;
  } catch {
    return false;
  }
}
