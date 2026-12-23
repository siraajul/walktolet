import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { ANSWER, scheduleStillFree } from '@/lib/notify';
import { stillFreePlan } from '@/lib/still-free';
import { useStore } from '@/lib/store';

/**
 * Asks owners weekly whether each flat is still free, and acts on the answer
 * wherever it was given: from the notification itself, or by opening it.
 */
export function StillFree() {
  const router = useRouter();
  const { ready, error, myListings, onboarded, confirmStillAvailable, setListingStatus } = useStore();
  const response = Notifications.useLastNotificationResponse();

  // The list is rebuilt on every store change; only these facts matter here.
  const plan = JSON.stringify(
    stillFreePlan(myListings).map(({ listing, at }) => ({
      id: listing.id,
      title: listing.title,
      at: at.getTime(),
    }))
  );
  // Opened with no signal, the list is empty because it failed to load, not
  // because the owner has no flats. The reminders already waiting must survive.
  const loaded = ready && !error;
  useEffect(() => {
    if (loaded) void scheduleStillFree(JSON.parse(plan)).catch(() => {});
  }, [loaded, plan]);

  useEffect(() => {
    if (!response || !ready || !onboarded) return;
    const id = response.notification.request.content.data?.listingId;
    Notifications.clearLastNotificationResponse();
    if (typeof id !== 'string') return;
    void Notifications.dismissNotificationAsync(response.notification.request.identifier);

    if (response.actionIdentifier === ANSWER.free) void confirmStillAvailable(id);
    else if (response.actionIdentifier === ANSWER.rented) void setListingStatus(id, 'rented');
    else router.push(`/listing/${id}`);
  }, [response, ready, onboarded, confirmStillAvailable, setListingStatus, router]);

  return null;
}
