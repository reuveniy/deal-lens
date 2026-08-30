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
