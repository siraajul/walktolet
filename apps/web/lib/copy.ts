import { areaNameIn, digitsIn, type Language, takaIn } from '@walktolet/core/format';
import { daysSinceConfirmed, type Listing, STALE_AFTER_DAYS } from '@walktolet/core/listings';

export type { Language };
export const LANGUAGES: Language[] = ['en', 'bn'];
export const isLanguage = (value: string): value is Language => value === 'en' || value === 'bn';

const en = {
  siteTitle: 'WalkToLet: flats to rent in Dhaka, on a map',
  siteDescription:
    'Every To-Let sign in Dhaka, pinned to its own gate. See the rent, the advance and the full move-in cost, then call the owner.',
  skip: 'Skip to the page',
  otherLanguage: 'বাংলা',

  navFlats: 'Flats',
  navRents: 'Rents by area',
  navOwners: 'For owners',

  heroTitle: 'To-Let signs, on a map',
  heroBody: 'Each flat is pinned to its own gate. See what it really costs to move in, then call the owner.',
  searchLabel: 'What are you looking for?',
  searchHint: 'Try “2 bed in Mirpur”',
  pickBudget: (rent: string) => `2 beds up to ${rent}`,
  pickBachelor: 'For bachelors',
  pickAdvance: 'Low advance',
  where: 'Where',
  allDhaka: 'All of Dhaka',
  maxRent: 'Rent up to',
  anyBudget: 'Any budget',
  who: 'Who’s moving in',
  anyone: 'Anyone',
  family: 'Family',
  bachelor: 'Bachelor',
  bedrooms: 'Bedrooms',
  any: 'Any',
  orMore: (n: number) => `${n} or more`,
  lowAdvance: 'One month’s advance or less',
  search: 'Show flats',

  latestTitle: 'Free now',
  seeAll: 'See all flats',

  stepsTitle: 'From sign to front door',
  steps: [
    ['Search the way you’d say it', 'Type an area, a size or who it’s for, in English or Bangla. Spelling doesn’t have to be perfect.'],
    ['Check the full cost', 'Every flat shows its advance and service charge added up, and how its rent compares nearby.'],
    ['Call, then walk over', 'You talk to the owner, not a broker. The pin takes you to the right gate.'],
  ],

  costTitle: 'The whole cost, before you travel',
  costBody:
    'The rent is only part of it. We add the advance and the service charge, so you know what to bring on the first day. Try it with your own numbers.',
  rentInMind: 'Rent you have in mind',
  advanceAsked: 'Advance the owner asks for',
  months: (n: number) => (n === 1 ? '1 month' : `${n} months`),
  costExample: 'Move-in day',
  freshTitle: 'Signs that come down',
  freshBody: `Owners confirm their flats are still free. After ${STALE_AFTER_DAYS} days without a word, the listing says it may be gone.`,
  snapTitle: 'Snap a sign you walk past',
  snapBody: 'Photograph a board on a gate and the app reads the number and rent for you, on your phone.',
  inTheApp: 'In the phone app',

  rentsTitle: 'What each area asks',
  rentsBody: 'Lowest to highest rent among the flats listed today.',
  typical: (rent: string) => `usually ${rent}`,
  flats: (n: number) => (n === 1 ? '1 flat' : `${n} flats`),

  ownersTitle: 'Got a flat to let? Hang your sign here',
  ownersBody:
    'Stand at your gate, drop the pin and add the rent. Renters call you directly. There’s no broker and nothing to pay.',
  ownersNote: 'You post from the WalkToLet phone app.',
  android: 'Android',
  iphone: 'iPhone',
  soon: 'Coming soon',

  askTitle: 'Before you ask',
  answers: [
    ['Do I pay anything?', 'No. Searching is free, calling the owner is free, and owners don’t pay to list.'],
    ['How do I know a flat is still free?', 'Each one says when its owner last confirmed it. The longer ago that was, the more it’s worth a call before you travel.'],
    ['How much advance can an owner ask for?', 'The rent control law sets the limit at one month’s rent. Many ask for more, so we show the advance on every flat and let you filter by it.'],
    ['Do you check the flats?', 'No, owners list them themselves. See a flat in person before you pay anyone.'],
  ],

  footer: 'To-Let signs in Dhaka, on a map.',
  mapData: 'Map data from OpenStreetMap',

  resultsTitle: 'Flats to rent in Dhaka',
  resultsIn: (area: string) => `Flats to rent in ${area}`,
  found: (n: number) => (n === 1 ? '1 flat free' : `${n} flats free`),
  noneTitle: 'Nothing fits yet',
  noneBody: 'Try fewer words, a higher rent or a wider area.',
  clear: 'Clear filters',
  mapLabel: 'Map of the flats',

  sampleNotice: 'These are sample flats, not real ones. The server can’t be reached.',
  downTitle: 'We can’t load the flats right now',
  downBody: 'The server isn’t answering. Try again in a few minutes.',

  aMonth: 'a month',
  beds: (n: number) => (n === 1 ? '1 bed' : `${n} beds`),
  baths: (n: number) => (n === 1 ? '1 bath' : `${n} baths`),
  sqft: (n: string) => `${n} sqft`,
  floor: (floor: string) => `Floor: ${floor}`,
  from: (date: string) => `Free from ${date}`,
  noBroker: 'From the owner',

  moveIn: 'What you need to move in',
  firstMonth: 'First month’s rent',
  advance: (n: number) => (n === 1 ? 'Advance, 1 month' : `Advance, ${n} months`),
  service: 'Service charge',
  total: 'Total',
  advanceLaw: 'The law limits the advance to one month’s rent. You can ask.',

  fairUsual: 'About the usual rent',
  fairBelow: (gap: string) => `${gap} below similar flats`,
  fairAbove: (gap: string) => `${gap} above similar flats`,
  fairNear: (n: number, beds: string, area: string, rent: string) =>
    `Against ${n} other flats with ${beds} in ${area}. They usually ask ${rent}.`,
  fairCity: (n: number, beds: string, rent: string) =>
    `Against ${n} other flats with ${beds} across Dhaka, where areas differ a lot. They usually ask ${rent}.`,

  whereTitle: 'Where the sign hangs',
  call: 'Call the owner',
  callSample: 'Sample flat, no number to call',
  walk: 'Walk there',
  openApp: 'Open in the app',
  back: 'All flats',

  unconfirmed: 'Availability not confirmed',
  today: 'Confirmed free today',
  yesterday: 'Confirmed free yesterday',
  daysAgo: (n: number) => `Confirmed free ${n} days ago`,
  maybeGone: (n: number) => `Not confirmed for ${n} days, may be gone`,

  goneTitle: 'This sign has come down',
  goneBody: 'The flat has been rented, or the link is wrong.',
};

export type Copy = typeof en;

const n2 = (n: number) => digitsIn('bn', n);

/** For headings: the joiner after the hyphen keeps the word on one line. */
const toLet = 'টু-\u2060লেট';

const bn: Copy = {
  siteTitle: 'WalkToLet: ঢাকায় বাসা ভাড়া, ম্যাপে',
  siteDescription:
    'ঢাকার টু-লেট, যে গেটে ঝুলছে ঠিক সেখানেই পিন করা। ভাড়া, অ্যাডভান্স আর উঠতে মোট কত লাগবে দেখুন, তারপর মালিককে কল করুন।',
  skip: 'মূল অংশে যান',
  otherLanguage: 'English',

  navFlats: 'ফ্ল্যাট',
  navRents: 'এলাকার ভাড়া',
  navOwners: 'মালিকদের জন্য',

  heroTitle: `${toLet}, এবার ম্যাপে`,
  heroBody: 'প্রতিটি ফ্ল্যাট তার নিজের গেটে পিন করা। উঠতে আসলে কত লাগবে দেখুন, তারপর মালিককে কল করুন।',
  searchLabel: 'কী খুঁজছেন?',
  searchHint: 'যেমন “মিরপুরে ২ বেড”',
  pickBudget: (rent) => `২ বেড, ${rent} পর্যন্ত`,
  pickBachelor: 'ব্যাচেলরদের জন্য',
  pickAdvance: 'কম অ্যাডভান্স',
  where: 'কোথায়',
  allDhaka: 'পুরো ঢাকা',
  maxRent: 'সর্বোচ্চ ভাড়া',
  anyBudget: 'যেকোনো বাজেট',
  who: 'কারা উঠবেন',
  anyone: 'যে কেউ',
  family: 'ফ্যামিলি',
  bachelor: 'ব্যাচেলর',
  bedrooms: 'বেডরুম',
  any: 'যেকোনো',
  orMore: (n) => `${n2(n)} বা বেশি`,
  lowAdvance: 'এক মাস বা কম অ্যাডভান্স',
  search: 'ফ্ল্যাট দেখুন',

  latestTitle: 'এখন খালি',
  seeAll: 'সব ফ্ল্যাট দেখুন',

  stepsTitle: `${toLet} থেকে ঘরের দরজা`,
  steps: [
    ['যেভাবে বলেন, সেভাবেই খুঁজুন', 'এলাকা, সাইজ বা কাদের জন্য লিখুন, বাংলায় বা ইংরেজিতে। বানান একটু ভুল হলেও চলবে।'],
    ['পুরো খরচ দেখে নিন', 'প্রতিটি ফ্ল্যাটে অ্যাডভান্স আর সার্ভিস চার্জ যোগ করা থাকে, সঙ্গে আশপাশের ভাড়ার তুলনা।'],
    ['কল করুন, তারপর হেঁটে যান', 'কথা হবে মালিকের সঙ্গে, দালালের সঙ্গে নয়। পিন আপনাকে ঠিক গেটে নিয়ে যাবে।'],
  ],

  costTitle: 'যাওয়ার আগেই পুরো খরচ',
  costBody: 'ভাড়াটাই সব নয়। অ্যাডভান্স আর সার্ভিস চার্জ যোগ করে দেখাই, যাতে প্রথম দিন কত লাগবে আগেই জানেন। নিজের হিসাবটা করে দেখুন।',
  rentInMind: 'যত ভাড়া ভাবছেন',
  advanceAsked: 'মালিক যত অ্যাডভান্স চান',
  months: (n) => `${n2(n)} মাস`,
  costExample: 'ওঠার দিন',
  freshTitle: `ভাড়া হলে ${toLet} নামে`,
  freshBody: `ফ্ল্যাট এখনো খালি কি না, মালিক জানান। ${n2(STALE_AFTER_DAYS)} দিন খবর না এলে আমরা লিখে দিই, হয়তো আর খালি নেই।`,
  snapTitle: `পথে ${toLet} দেখলে ছবি তুলুন`,
  snapBody: 'গেটের বোর্ডের ছবি তুললেই অ্যাপ নম্বর আর ভাড়া পড়ে নেয়, আপনার ফোনেই।',
  inTheApp: 'ফোনের অ্যাপে',

  rentsTitle: 'কোন এলাকায় কত ভাড়া',
  rentsBody: 'আজ যেসব ফ্ল্যাট আছে, তার সর্বনিম্ন থেকে সর্বোচ্চ ভাড়া।',
  typical: (rent) => `সাধারণত ${rent}`,
  flats: (n) => `${n2(n)}টি ফ্ল্যাট`,

  ownersTitle: `ভাড়া দেওয়ার ফ্ল্যাট আছে? ${toLet} এখানে ঝুলান`,
  ownersBody: 'গেটে দাঁড়িয়ে পিন দিন, ভাড়া লিখুন। ভাড়াটিয়া সরাসরি আপনাকে কল করবেন। দালাল নেই, কোনো খরচও নেই।',
  ownersNote: 'পোস্ট করতে হয় WalkToLet ফোন অ্যাপ থেকে।',
  android: 'অ্যান্ড্রয়েড',
  iphone: 'আইফোন',
  soon: 'শিগগিরই আসছে',

  askTitle: 'যা জানতে চাইতে পারেন',
  answers: [
    ['কোনো টাকা লাগবে?', 'না। খোঁজা ফ্রি, মালিককে কল করাও ফ্রি, আর মালিকদেরও পোস্ট করতে কিছু লাগে না।'],
    ['ফ্ল্যাট এখনো খালি কি না বুঝব কীভাবে?', 'মালিক শেষ কবে নিশ্চিত করেছেন, প্রতিটি ফ্ল্যাটে তা লেখা থাকে। যত বেশি দিন আগে, যাওয়ার আগে কল করা তত জরুরি।'],
    ['মালিক কত অ্যাডভান্স চাইতে পারেন?', 'বাড়িভাড়া নিয়ন্ত্রণ আইনে সীমা এক মাসের ভাড়া। অনেকে বেশি চান, তাই প্রতিটি ফ্ল্যাটে অ্যাডভান্স দেখাই, আর তা দিয়ে ফিল্টারও করা যায়।'],
    ['আপনারা কি ফ্ল্যাট যাচাই করেন?', 'না, মালিকেরা নিজেরাই পোস্ট করেন। কাউকে টাকা দেওয়ার আগে নিজে গিয়ে ফ্ল্যাট দেখে নিন।'],
  ],

  footer: 'ঢাকার টু-লেট, ম্যাপে।',
  mapData: 'ম্যাপের তথ্য OpenStreetMap থেকে',

  resultsTitle: 'ঢাকায় ভাড়ার ফ্ল্যাট',
  resultsIn: (area) => `${area} এলাকায় ভাড়ার ফ্ল্যাট`,
  found: (n) => `${n2(n)}টি ফ্ল্যাট খালি`,
  noneTitle: 'এখনো কিছু মেলেনি',
  noneBody: 'কম শব্দ লিখে, ভাড়া একটু বাড়িয়ে বা বড় এলাকা নিয়ে দেখুন।',
  clear: 'ফিল্টার মুছুন',
  mapLabel: 'ফ্ল্যাটগুলোর ম্যাপ',

  sampleNotice: 'এগুলো নমুনা ফ্ল্যাট, আসল নয়। সার্ভারে যাওয়া যাচ্ছে না।',
  downTitle: 'এখন ফ্ল্যাট দেখানো যাচ্ছে না',
  downBody: 'সার্ভার সাড়া দিচ্ছে না। কয়েক মিনিট পরে আবার চেষ্টা করুন।',

  aMonth: 'মাসে',
  beds: (n) => `${n2(n)} বেড`,
  baths: (n) => `${n2(n)} বাথ`,
  sqft: (n) => `${n} বর্গফুট`,
  floor: (floor) => `তলা: ${floor}`,
  from: (date) => `${date} থেকে খালি`,
  noBroker: 'সরাসরি মালিক',

  moveIn: 'উঠতে যা লাগবে',
  firstMonth: 'প্রথম মাসের ভাড়া',
  advance: (n) => `অ্যাডভান্স, ${n2(n)} মাস`,
  service: 'সার্ভিস চার্জ',
  total: 'মোট',
  advanceLaw: 'আইনে অ্যাডভান্সের সীমা এক মাসের ভাড়া। বলে দেখতে পারেন।',

  fairUsual: 'ভাড়া স্বাভাবিক',
  fairBelow: (gap) => `একই রকম ফ্ল্যাটের চেয়ে ${gap} কম`,
  fairAbove: (gap) => `একই রকম ফ্ল্যাটের চেয়ে ${gap} বেশি`,
  fairNear: (n, beds, area, rent) => `${area} এলাকার আরও ${n2(n)}টি ${beds} ফ্ল্যাটের সঙ্গে তুলনা। সাধারণত ভাড়া ${rent}।`,
  fairCity: (n, beds, rent) =>
    `পুরো ঢাকার আরও ${n2(n)}টি ${beds} ফ্ল্যাটের সঙ্গে তুলনা, এলাকাভেদে ভাড়া অনেক আলাদা। সাধারণত ভাড়া ${rent}।`,

  whereTitle: `${toLet} যেখানে ঝুলছে`,
  call: 'মালিককে কল করুন',
  callSample: 'নমুনা ফ্ল্যাট, কল করার নম্বর নেই',
  walk: 'হেঁটে যান',
  openApp: 'অ্যাপে খুলুন',
  back: 'সব ফ্ল্যাট',

  unconfirmed: 'খালি আছে কি না নিশ্চিত নয়',
  today: 'আজই জানা গেছে, খালি আছে',
  yesterday: 'গতকাল জানা গেছে, খালি আছে',
  daysAgo: (n) => `${n2(n)} দিন আগে জানা গেছে, খালি আছে`,
  maybeGone: (n) => `${n2(n)} দিন খবর নেই, হয়তো আর খালি নেই`,

  goneTitle: `এই ${toLet} নেমে গেছে`,
  goneBody: 'ফ্ল্যাটটি ভাড়া হয়ে গেছে, অথবা লিংকটি ভুল।',
};

export const copyIn = (language: Language): Copy => (language === 'bn' ? bn : en);

/** Places that are not on the list of areas but do turn up in listings. */
const PLACES: Record<string, string> = { Lalbagh: 'লালবাগ' };

/** An area, or whatever the owner typed when we have no translation for it. */
export const area = (language: Language, label: string) =>
  areaNameIn(language, label) ?? PLACES[label] ?? digitsIn(language, label);

export const taka = takaIn;

export function dateIn(language: Language, iso: string): string {
  return new Date(iso).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  });
}

export function freshness(copy: Copy, listing: Listing): { text: string; fresh: boolean } {
  const days = daysSinceConfirmed(listing);
  if (days === null) return { text: copy.unconfirmed, fresh: false };
  if (days > STALE_AFTER_DAYS) return { text: copy.maybeGone(days), fresh: false };
  return { text: days <= 0 ? copy.today : days === 1 ? copy.yesterday : copy.daysAgo(days), fresh: true };
}
