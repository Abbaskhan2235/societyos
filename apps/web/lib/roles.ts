export const roles = {
  'super-admin': {
    value: 'SUPER_ADMIN', name: 'Platform Super Admin', shortName: 'Super Admin',
    description: 'Manage societies, Society Admin assignments, platform accounts, categories and platform oversight.',
    access: 'Use your platform administrator account. The first account is created through secure setup.',
  },
  'society-admin': {
    value: 'SOCIETY_ADMIN', name: 'Society Admin', shortName: 'Society Admin',
    description: 'Manage your assigned society, residents, provider verification, campaigns and complaints.',
    access: 'Your Platform Super Admin creates or assigns your Society Admin account.',
  },
  resident: {
    value: 'RESIDENT', name: 'Resident', shortName: 'Resident',
    description: 'Request services, compare quotations, track bookings and join your society’s campaigns.',
    access: 'Use your resident account for services in your own society.',
  },
  provider: {
    value: 'PROVIDER', name: 'Service Provider', shortName: 'Provider',
    description: 'Offer your services, submit quotations and manage your assigned jobs.',
    access: 'Use your provider account. Society approval is required before receiving eligible requests.',
  },
} as const;
export type RoleSlug = keyof typeof roles;
export const roleSlugs = Object.keys(roles) as RoleSlug[];
export function isRoleSlug(value: string): value is RoleSlug {
  return Object.prototype.hasOwnProperty.call(roles, value);
}
