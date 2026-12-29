import { z } from 'zod';

const label = z.string().trim().min(1).max(120);
const amount = z.number().finite().min(0).max(1e12);
const currency = z.string().regex(/^[A-Z]{3}$/);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const id = z.string().regex(/^[a-zA-Z0-9]{20}$/);
const base = z.object({ label, currency, amount: amount.positive(), date: z.string().date() });
export const recordSchema = z.discriminatedUnion('kind', [
  base.extend({
    kind: z.literal('dividends'),
    cost: amount,
    frequency: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(12)]),
  }),
  base.extend({ kind: z.literal('business'), category: label }),
  base.extend({ kind: z.literal('events'), saved: amount }),
  base.extend({ kind: z.literal('challenge'), weeks: z.number().int().min(1).max(104), saved: amount }),
  base.extend({ kind: z.literal('fx'), source: currency, rate: z.number().positive().max(1e8) }),
]);
export const recordKinds = z.enum(['dividends', 'business', 'events', 'challenge', 'fx']);
export type RecordKind = z.infer<typeof recordKinds>;
export type SavedRecord = z.infer<typeof recordSchema> & { id: string };
const snapshot = z.object({ month, currency, income: amount, expenses: amount });
export type SharedTotals = z.infer<typeof snapshot>;
export type Household = {
  id: string;
  owner: string;
  guest: string;
  accepted: boolean;
  ownerTotals?: SharedTotals;
  guestTotals?: SharedTotals;
};
export type VaultFile = { id: string; label: string; size: number; date: string };
export const maxFileSize = 700 * 1024;
export const requestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list'), kind: recordKinds }),
  z.object({ action: z.literal('save'), record: recordSchema }),
  z.object({ action: z.literal('remove'), kind: recordKinds, id }),
  z.object({ action: z.literal('progress'), kind: z.enum(['challenge', 'events']), id, saved: amount }),
  z.object({ action: z.literal('files') }),
  z.object({
    action: z.literal('upload'),
    label,
    data: z
      .string()
      .max(Math.ceil(maxFileSize / 3) * 4)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }),
  z.object({ action: z.literal('download'), id }),
  z.object({ action: z.literal('erase'), id }),
  z.object({ action: z.literal('households') }),
  z.object({
    action: z.literal('invite'),
    guest: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{1,128}$/),
  }),
  z.object({ action: z.literal('accept'), id }),
  z.object({ action: z.literal('leave'), id }),
  z.object({ action: z.literal('publish'), id, snapshot }),
]);

export function householdUpdate(house: Household, uid: string, command: z.infer<typeof requestSchema>) {
  if (house.owner !== uid && house.guest !== uid) return null;
  if (command.action === 'leave') return 'delete';
  if (command.action === 'accept' && house.guest === uid) return { accepted: true };
  if (command.action === 'publish' && house.accepted)
    return { [uid === house.owner ? 'ownerTotals' : 'guestTotals']: command.snapshot };
  return null;
}

export function fileExtension(bytes: Uint8Array) {
  if (bytes.length < 8) return null;
  if ([37, 80, 68, 70, 45].every((v, i) => bytes[i] === v)) return 'pdf';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return 'png';
  if ([255, 216, 255].every((v, i) => bytes[i] === v)) return 'jpg';
  return null;
}
