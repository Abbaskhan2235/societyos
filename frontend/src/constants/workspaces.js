export const rolePath = { RESIDENT: 'resident', PROVIDER: 'provider', SOCIETY_ADMIN: 'society-admin', SUPER_ADMIN: 'super-admin' };
export const navigation = {
  RESIDENT: ['overview','providers','requests','bookings','campaigns','reviews','complaints','notifications','profile'],
  PROVIDER: ['overview','requests','quotes','jobs','categories','coverage','availability','feedback','campaigns','notifications','profile'],
  SOCIETY_ADMIN: ['overview','society-settings','blocks','houses','memberships','residents','provider-verification','provider-reviews','requests','bookings','campaigns','complaints','reports','notifications','profile'],
  SUPER_ADMIN: ['overview','societies','admin-assignments','users','provider-oversight','categories','requests','bookings','campaigns','complaints','reports','audit','notifications','profile'],
};
export const aliases = { 'provider-reviews': 'reviews', jobs: 'bookings', feedback: 'reviews', coverage: 'providers', availability: 'profile', 'society-settings': 'societies', blocks: 'societies', houses: 'societies', memberships: 'users', residents: 'users', 'provider-verification': 'providers', 'provider-oversight': 'providers', 'admin-assignments': 'societies' };
export const moduleTitles = { 'provider-reviews': 'Provider reviews', overview: 'Dashboard', 'society-settings': 'Society settings', houses: 'Houses & units', blocks: 'Blocks', memberships: 'Resident memberships', residents: 'Residents', 'provider-verification': 'Provider verification', 'provider-oversight': 'Provider oversight', 'admin-assignments': 'Society Admin assignments', coverage: 'Coverage & verification', availability: 'Availability', jobs: 'Jobs', feedback: 'Customer feedback' };
