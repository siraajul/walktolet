import type { ImageSource } from 'expo-image';

/** Each area by the landmark people know it by. The same scenes as the website. */
export const AREA_ART: Record<string, ImageSource | number> = {
  Badda: require('@/assets/art/areas/badda.webp'),
  Banani: require('@/assets/art/areas/banani.webp'),
  Bashundhara: require('@/assets/art/areas/bashundhara.webp'),
  Dhanmondi: require('@/assets/art/areas/dhanmondi.webp'),
  Farmgate: require('@/assets/art/areas/farmgate.webp'),
  Gulshan: require('@/assets/art/areas/gulshan.webp'),
  Mirpur: require('@/assets/art/areas/mirpur.webp'),
  Mohakhali: require('@/assets/art/areas/mohakhali.webp'),
  Mohammadpur: require('@/assets/art/areas/mohammadpur.webp'),
  Motijheel: require('@/assets/art/areas/motijheel.webp'),
  'Old Dhaka': require('@/assets/art/areas/old-dhaka.webp'),
  Uttara: require('@/assets/art/areas/uttara.webp'),
};
