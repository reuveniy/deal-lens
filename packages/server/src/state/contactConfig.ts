import { z } from 'zod';
import { JsonState } from './jsonState.ts';

const Schema = z.object({ recipient: z.string().email() });

/**
 * Where contact-form submissions are emailed. Admin-editable at runtime and
 * persisted mode-600 on the volume (like every other runtime secret/config),
 * so it survives image rebuilds. The recipient address is not a secret — it is
 * returned in full to the admin UI (unlike the mail app-password / API keys).
 */
export class ContactConfig {
  private readonly state: JsonState<typeof Schema>;
  private current: z.infer<typeof Schema>;

  constructor(stateDir: string, defaultRecipient: string) {
    this.state = new JsonState(stateDir, 'contact-config', Schema, { recipient: defaultRecipient });
    this.current = this.state.load();
  }

  recipient(): string {
    return this.current.recipient;
  }

  setRecipient(email: string): void {
    this.current = { recipient: email };
    this.state.save(this.current);
  }
}
