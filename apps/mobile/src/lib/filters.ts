import { t, taka } from '@/lib/i18n';

export * from '@walktolet/core/filters';

export function formatBudget(maxRent: number | null): string {
  return maxRent === null ? t('Any budget') : taka(maxRent);
}
