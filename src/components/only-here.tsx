import { Notice } from '@/components/ui/kit';
import { SHARED } from '@/lib/community';
import { t } from '@/lib/i18n';

/**
 * Shown wherever someone would expect others to see what they add. They would
 * otherwise wait for calls that cannot come. Goes away with the server.
 */
export function OnlyHere() {
  if (SHARED) return null;
  return (
    <Notice icon="phone-portrait-outline">
      {t('Saved on this phone only for now. Other people can’t see it yet.')}
    </Notice>
  );
}
