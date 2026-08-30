import { z } from 'zod';

/** Live "market pulse" — real numbers from the in-memory store (never invented). */
export interface Pulse {
  /** Total deals loaded in the store (deals.length). */
  deals: number;
  /** Distinct cities covered (store.cities.length). */
  cities: number;
  /** ISO timestamp of the current store build (store.builtAt). */
  lastRefresh: string;
}

/** The fixed contact-form topics (spec §4 / content/site-copy.md). */
export const CONTACT_TOPICS = ['general', 'data', 'api', 'accessibility'] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/**
 * A contact-form submission. `website` is a honeypot — real users never fill it;
 * bots that do are silently dropped. Validated on both ends (spec §6).
 */
export const ContactInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(10).max(2000),
  /**
   * Honeypot — real users never fill it. We accept any value at the schema
   * level so a filled field passes validation, then the route silently drops
   * the submission with a fake success (deception over a 400, so bots don't
   * learn to adapt — consistent with the anti-scraping stance in spec §6).
   */
  website: z.string().max(200).optional().default(''),
});
export type ContactInput = z.infer<typeof ContactInputSchema>;

export interface ContactResult {
  ok: boolean;
}

/** One stored inbox entry (contact form → JSON-on-volume, surfaced in /admin). */
export interface ContactMessage {
  id: string;
  receivedAt: string;
  name: string;
  email: string;
  topic: ContactTopic;
  message: string;
}
