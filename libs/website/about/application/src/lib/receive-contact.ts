import {
  checkContact,
  contactIsOn,
  MESSAGES_PER_DAY,
  type ContactMessage,
} from '@detour/website/about/domain';

export type ContactResult = 'saved' | 'tooMany' | 'disabled';
export interface ContactBox {
  send(message: ContactMessage): Promise<ContactResult>;
}

/** A separate log per form. Reservations include sends still being checked. */
export interface ContactLog {
  reserve(visitor: string, at: Date): Promise<readonly Date[]>;
  release(visitor: string, at: Date): Promise<void>;
}

interface ContactPorts {
  flags(): Promise<unknown>;
  log: ContactLog;
  accepts(token: string, visitor: string): Promise<boolean>;
  save(value: ContactMessage): Promise<void>;
}

export type Reception = ContactResult | 'invalid' | 'notHuman';

export class ReceiveContact {
  constructor(private readonly ports: ContactPorts) {}
  async execute({
    message,
    email,
    visitor,
    token,
  }: ContactMessage & { visitor: string; token: string }): Promise<Reception> {
    const checked = checkContact(message, email);
    if ('problems' in checked) return 'invalid';
    if (!contactIsOn(await this.ports.flags())) return 'disabled';
    const { log } = this.ports;
    const now = new Date();
    const previous = await log.reserve(visitor, now);
    let saved = false;
    try {
      if (previous.length >= MESSAGES_PER_DAY) return 'tooMany';
      if (!(await this.ports.accepts(token, visitor))) return 'notHuman';
      // Turnstile may take several seconds. A manager can close the form meanwhile.
      if (!contactIsOn(await this.ports.flags())) return 'disabled';
      await this.ports.save(checked.value);
      saved = true;
      return 'saved';
    } finally {
      if (!saved) await log.release(visitor, now);
    }
  }
}
