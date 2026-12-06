import { describe, expect, it } from 'vitest';

import { Genre } from './genre.ts';

describe('Genre.classify', () => {
  it.each(
    [
      [{ tourism: 'museum' }, 'museum'],
      [{ amenity: 'place_of_worship', tourism: 'attraction' }, 'worship'],
      [{ leisure: 'garden' }, 'garden'],
      [{ amenity: 'parking' }, 'parking'],
      [{ type: 'route', route: 'bus' }, 'transport'],
      [{ leisure: 'sports_centre' }, 'sports'],
      [{ amenity: 'toilets' }, 'toilets'],
      [{ amenity: 'karaoke_box' }, 'karaoke'],
      [{ tourism: 'zoo' }, 'leisure'],
      [{ amenity: 'cinema' }, 'culture'],
      [{ building: 'yes' }, 'other'],
    ] as const,
  )('%o は %s', (tags, expected) => {
    expect(Genre.classify(tags)).toBe(expected);
  });
});
