import { describe, expect, it } from 'vitest';
import { crosslinks } from './crosslinks.js';
import { urls } from './divelog-config.js';

describe('blog cross-links', () => {
  it('point where the dive log is mounted', () => {
    expect(crosslinks.dive('0409')).toEqual({ href: urls.dive('409'), text: 'dive #409' });
    expect(crosslinks.site('MEX-Mayan-Blue')).toEqual({ href: urls.site('mex-mayan-blue') });
  });

  it('leave a dive reference that is not a number alone', () => {
    expect(crosslinks.dive('latest')).toBeNull();
  });
});
