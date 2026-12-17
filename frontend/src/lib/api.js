export const label = (value) => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
export const money = (minor) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(minor / 100);
export const localDate = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
