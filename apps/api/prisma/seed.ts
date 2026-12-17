import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
const db = new PrismaClient();
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Development seed is forbidden in production');
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error('Set DEMO_PASSWORD to at least 12 characters in apps/api/.env');
  const passwordHash = await hash(password, 12);
  for (const name of ['Plumbing', 'Electrical', 'AC maintenance', 'Cleaning', 'Pest control', 'Carpentry']) {
    await db.serviceCategory.upsert({ where: { name }, create: { name }, update: {} });
  }
  const categories = await db.serviceCategory.findMany();
  const account = (email: string, name: string, role: 'SUPER_ADMIN' | 'SOCIETY_ADMIN' | 'RESIDENT' | 'PROVIDER') => db.user.upsert({ where: { email }, create: { name, email, role, passwordHash }, update: {} });
  await account('super@demo.societyos.test', 'Demo Platform Administrator', 'SUPER_ADMIN');
  for (const [index, name] of ['Sunrise Heights (Demo)', 'Green Valley (Demo)'].entries()) {
    const id = `demo-society-${index}`;
    await db.society.upsert({ where: { id }, create: { id, name, address: 'Fictional development community, Peshawar' }, update: {} });
    const admin = await account(`admin${index + 1}@demo.societyos.test`, index ? 'Sara Ahmed (Demo)' : 'Hamza Khan (Demo)', 'SOCIETY_ADMIN');
    await db.societyMembership.upsert({ where: { userId_societyId: { userId: admin.id, societyId: id } }, create: { userId: admin.id, societyId: id, approved:true, status:'APPROVED' }, update: {} });
    for (let n = 1; n <= 3; n++) {
      const unit = await db.unit.upsert({ where: { societyId_label: { societyId: id, label: `A-${100 + n}` } }, create: { societyId: id, label: `A-${100 + n}` }, update: {} });
      const resident = await account(`resident${index + 1}${n}@demo.societyos.test`, ['Ayesha Ali', 'Bilal Shah', 'Maryam Khan'][n - 1] + ' (Demo)', 'RESIDENT');
      await db.societyMembership.upsert({ where: { userId_societyId: { userId: resident.id, societyId: id } }, create: { userId: resident.id, societyId: id, unitId: unit.id, approved:true, status:'APPROVED' }, update: {} });
    }
    const category = categories.find(c => c.name === 'Plumbing')!;
    for (let n = 1; n <= 3; n++) {
      const provider = await account(`provider${index + 1}${n}@demo.societyos.test`, `Demo technician ${index + 1}${n}`, 'PROVIDER');
      const profile = await db.providerProfile.upsert({ where: { userId: provider.id }, create: { userId: provider.id, businessName: `${n === 1 ? 'Neighbourhood' : 'Reliable'} Home Services ${index + 1} (Demo)`, description: 'Fictional provider for local development and workflow testing.', categories: { create: categories.map(c => ({ categoryId: c.id })) } }, update: {} });
      await db.providerSocietyEligibility.upsert({ where: { providerId_societyId: { providerId: profile.id, societyId: id } }, create: { providerId: profile.id, societyId: id, status: n === 2 ? 'PENDING' : 'VERIFIED' }, update: {} });
    }
    const resident = await db.user.findUniqueOrThrow({ where: { email: `resident${index + 1}1@demo.societyos.test` } });
    const profiles = await db.providerProfile.findMany({ where: { eligibility: { some: { societyId: id, status: 'VERIFIED' } } } });
    await db.serviceRequest.upsert({ where: { id: `demo-request-${index}` }, create: { id: `demo-request-${index}`, residentId: resident.id, societyId: id, categoryId: category.id, title: 'Kitchen tap leaking (Demo)', description: 'The kitchen tap drips after closing. Please inspect and quote for a repair.', invitations: { create: profiles.map(p => ({ providerId: p.id })) } }, update: {} });
    await db.bulkCampaign.upsert({ where: { id: `demo-campaign-${index}` }, create: { id: `demo-campaign-${index}`, societyId: id, categoryId: categories.find(c => c.name === 'AC maintenance')!.id, title: 'Community AC maintenance (Demo)', description: 'Voluntary group interest for AC servicing. Any pricing depends on actual provider offers.', deadline: new Date(Date.now() + 30 * 86400000) }, update: {} });
    for (const [scenario, state] of ['QUOTES_RECEIVED', 'BOOKED', 'IN_PROGRESS', 'COMPLETED'].entries()) {
      const requestId = `demo-scenario-${index}-${scenario}`;
      if (await db.serviceRequest.findUnique({ where: { id: requestId } })) continue;
      await db.$transaction(async tx => {
        await tx.serviceRequest.create({ data: { id: requestId, residentId: resident.id, societyId: id, categoryId: category.id, title: ['Bathroom repair', 'Water tank inspection', 'Tap replacement', 'Kitchen plumbing'][scenario] + ' (Demo)', description: 'Fictional seed scenario for demonstration; no real work or payment has taken place.', status: state as 'QUOTES_RECEIVED' | 'BOOKED' | 'IN_PROGRESS' | 'COMPLETED', invitations: { create: profiles.map(p => ({ providerId: p.id })) } } });
        for (const [pIndex, profile] of profiles.entries()) {
          const selected = scenario > 0 && pIndex === 0;
          const quote = await tx.quotation.create({ data: { requestId, providerId: profile.id, amountMinor: (1500 + pIndex * 500) * 100, scope: 'Inspection and basic labour (fictional demo)', exclusions: 'Parts and additional repairs', durationHours: 2, proposedAt: new Date(Date.now() + (scenario === 3 ? -1 : 2) * 86400000), status: selected ? 'SELECTED' : scenario > 0 ? 'NOT_SELECTED' : 'SUBMITTED' } });
          if (selected) {
            const status = scenario === 1 ? 'SCHEDULED' : scenario === 2 ? 'IN_PROGRESS' : 'COMPLETED';
            const history = ['AWAITING_CONFIRMATION', 'ACCEPTED', ...(scenario === 1 ? ['SCHEDULED'] : ['IN_PROGRESS']), ...(scenario === 3 ? ['COMPLETED'] : [])] as ('AWAITING_CONFIRMATION' | 'ACCEPTED' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED')[];
            const booking = await tx.booking.create({ data: { requestId, quotationId: quote.id, providerId: profile.id, status, history: { create: history.map(s => ({ status: s, actorId: s === 'AWAITING_CONFIRMATION' ? resident.id : profile.userId })) }, cash: { create: { amountMinor: quote.amountMinor, status: scenario === 3 ? 'CONFIRMED' : 'UNRECORDED', actorId: scenario === 3 ? profile.userId : undefined } } } });
            if (scenario === 3) await tx.review.create({ data: { bookingId: booking.id, residentId: resident.id, rating: 4, comment: 'Fictional demonstration review. Not an actual customer endorsement.' } });
          }
        }
      });
    }
    if (!await db.complaint.findUnique({ where: { id: `demo-complaint-${index}` } })) await db.complaint.create({ data: { id: `demo-complaint-${index}`, residentId: resident.id, societyId: id, requestId: `demo-scenario-${index}-3`, subject: 'Follow-up clarification (Demo)', description: 'Fictional complaint example for testing administrator responses.', history: { create: { actorId: resident.id, status: 'OPEN', message: 'Please clarify the scope of the fictional completed job.' } } } });
    if (!await db.inAppNotification.findFirst({ where: { userId: resident.id, message: 'Welcome to SocietyOS. This is fictional DEVELOPMENT DATA.' } })) await db.inAppNotification.create({ data: { userId: resident.id, message: 'Welcome to SocietyOS. This is fictional DEVELOPMENT DATA.' } });
  }
  console.log('Fictional development seed complete. Demo passwords are taken from your private DEMO_PASSWORD setting.');
}
main().catch(() => { console.error('Seed failed. Check database connectivity and DEMO_PASSWORD.'); process.exitCode = 1; }).finally(() => db.$disconnect());
