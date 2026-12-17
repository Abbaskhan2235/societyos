import type { BookingStatus } from '@prisma/client';
export const transitions: Record<BookingStatus, BookingStatus[]> = {
  AWAITING_CONFIRMATION: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['SCHEDULED', 'IN_PROGRESS', 'CANCELLED'],
  SCHEDULED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'DISPUTED'],
  COMPLETED: ['DISPUTED'], CANCELLED: [], DISPUTED: [],
};
export function canTransition(from: BookingStatus, to: BookingStatus) {
  return transitions[from].includes(to);
}
export function moneyToMinor(value: number) {
  if (!Number.isFinite(value) || value <= 0 || value > 10000000) throw new Error('Invalid PKR amount');
  return Math.round(value * 100);
}
