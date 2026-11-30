import { tk } from './i18n';

export const ROLE_LABELS = { user: tk('Student'), vendor: tk('Vendor'), admin: tk('Admin') };

export function initialsOf(name, email) {
  const src = (name || email || '?').trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
}
