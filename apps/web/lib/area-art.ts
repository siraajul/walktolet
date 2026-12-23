import type { StaticImageData } from 'next/image';

import badda from '@/art/areas/badda.webp';
import banani from '@/art/areas/banani.webp';
import bashundhara from '@/art/areas/bashundhara.webp';
import dhanmondi from '@/art/areas/dhanmondi.webp';
import farmgate from '@/art/areas/farmgate.webp';
import gulshan from '@/art/areas/gulshan.webp';
import lalbagh from '@/art/areas/lalbagh.webp';
import mirpur from '@/art/areas/mirpur.webp';
import mohakhali from '@/art/areas/mohakhali.webp';
import mohammadpur from '@/art/areas/mohammadpur.webp';
import motijheel from '@/art/areas/motijheel.webp';
import oldDhaka from '@/art/areas/old-dhaka.webp';
import uttara from '@/art/areas/uttara.webp';
import street from '@/art/street.webp';

const SCENES: Record<string, StaticImageData> = {
  Badda: badda,
  Banani: banani,
  Bashundhara: bashundhara,
  Dhanmondi: dhanmondi,
  Farmgate: farmgate,
  Gulshan: gulshan,
  Lalbagh: lalbagh,
  Mirpur: mirpur,
  Mohakhali: mohakhali,
  Mohammadpur: mohammadpur,
  Motijheel: motijheel,
  'Old Dhaka': oldDhaka,
  Uttara: uttara,
};

/** Each area by the landmark people know it by. Anywhere else is a street. */
export const sceneOf = (area: string): StaticImageData => SCENES[area] ?? street;
