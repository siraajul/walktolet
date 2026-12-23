const words = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "today", "yesterday", "34 days ago". */
export function daysAgo(stamp: string | undefined): string {
  if (!stamp) return 'never';
  return words.format(-Math.floor((Date.now() - new Date(stamp).getTime()) / 86_400_000), 'day');
}

/** The team is in Dhaka, wherever the server is. */
const clock = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });
const calendar = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Dhaka' });

export const dateAndTime = (stamp: string) => clock.format(new Date(stamp));
export const dateOnly = (stamp: string) => calendar.format(new Date(stamp));
