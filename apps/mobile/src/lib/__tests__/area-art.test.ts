import { AREA_ART } from '@/lib/area-art';
import { AREAS } from '@/lib/areas';

test('every area on the list has a picture', () => {
  expect(AREAS.map((area) => area.name).filter((name) => !AREA_ART[name])).toEqual([]);
});
