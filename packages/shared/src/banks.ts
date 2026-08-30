import { z } from 'zod';

/**
 * Israeli mortgage lenders. `brandColor` + short label drive placeholder
 * wordmark badges — real logos are trademarked and need licensed assets, so
 * they are not embedded here. `email` is a routing placeholder until a real
 * mortgage-intake address is configured per bank.
 */
export interface Bank {
  id: string;
  nameHe: string;
  nameEn: string;
  short: string; // wordmark text
  brandColor: string;
  email: string;
}

export const BANKS: Bank[] = [
  {
    id: 'mizrahi',
    nameHe: 'מזרחי-טפחות',
    nameEn: 'Mizrahi-Tefahot',
    short: 'טפחות',
    brandColor: '#E1251B',
    email: 'mortgage@mizrahi-tefahot.example',
  },
  {
    id: 'leumi',
    nameHe: 'בנק לאומי',
    nameEn: 'Bank Leumi',
    short: 'Leumi',
    brandColor: '#00307D',
    email: 'mortgage@leumi.example',
  },
  {
    id: 'hapoalim',
    nameHe: 'בנק הפועלים',
    nameEn: 'Bank Hapoalim',
    short: 'הפועלים',
    brandColor: '#E4022E',
    email: 'mortgage@hapoalim.example',
  },
  {
    id: 'discount',
    nameHe: 'בנק דיסקונט',
    nameEn: 'Discount Bank',
    short: 'Discount',
    brandColor: '#00954C',
    email: 'mortgage@discountbank.example',
  },
  {
    id: 'jerusalem',
    nameHe: 'בנק ירושלים',
    nameEn: 'Bank of Jerusalem',
    short: 'ירושלים',
    brandColor: '#5B2A86',
    email: 'mortgage@bankjerusalem.example',
  },
  {
    id: 'beinleumi',
    nameHe: 'הבינלאומי',
    nameEn: 'First International',
    short: 'Beinleumi',
    brandColor: '#0072BC',
    email: 'mortgage@fibi.example',
  },
  {
    id: 'mercantile',
    nameHe: 'מרכנתיל',
    nameEn: 'Mercantile',
    short: 'Mercantile',
    brandColor: '#D6001C',
    email: 'mortgage@mercantile.example',
  },
];

export const BANK_IDS = BANKS.map((b) => b.id) as [string, ...string[]];

export const MaritalStatusSchema = z.enum(['single', 'married']);
export type MaritalStatus = z.infer<typeof MaritalStatusSchema>;

export const MortgageApplicationSchema = z.object({
  budget: z.number().int().min(1),
  bankIds: z.array(z.enum(BANK_IDS)).min(1).max(BANKS.length),
  phone: z.string().regex(/^0\d{1,2}-?\d{7}$/, 'Israeli phone'),
  maritalStatus: MaritalStatusSchema,
});
export type MortgageApplication = z.infer<typeof MortgageApplicationSchema>;

export const DelegationStatusSchema = z.object({
  platformConfigured: z.boolean(), // admin set the platform sender account
  userGranted: z.boolean(), // this user granted send-on-behalf
  senderAddress: z.string().nullable(),
});
export type DelegationStatus = z.infer<typeof DelegationStatusSchema>;

export const SendResultSchema = z.object({
  sent: z.array(z.object({ bankId: z.string(), ok: z.boolean(), error: z.string().nullable() })),
  allOk: z.boolean(),
});
export type SendResult = z.infer<typeof SendResultSchema>;
