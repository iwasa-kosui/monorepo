import { describe, expect, it } from 'vitest';

import { BACKS, COMPANIES, companyName, findCompany, FRONTS } from './company.ts';

describe('COMPANIES', () => {
  it('社名に重複がない', () => {
    const names = COMPANIES.map(companyName);
    expect(new Set(names).size).toBe(names.length);
  });

  it('リールの絵柄はどれも、いずれかの会社で使われている', () => {
    for (const front of FRONTS) {
      expect(COMPANIES.some((company) => company.front === front)).toBe(true);
    }
    for (const back of BACKS) {
      expect(COMPANIES.some((company) => company.back === back)).toBe(true);
    }
  });
});

describe('findCompany', () => {
  it('前半と後半が揃えば会社を返す', () => {
    expect(findCompany('カオ', 'ナビ')).toEqual({ front: 'カオ', back: 'ナビ' });
  });

  it('揃わなければ undefined を返す', () => {
    expect(findCompany('カオ', 'ハシ')).toBeUndefined();
  });
});
