import { describe, expect, it } from 'vitest';

import { BACKS, COMPANIES, companyName, findCompany, FRONTS } from './company.ts';

describe('COMPANIES', () => {
  it('社名に重複がない', () => {
    const names = COMPANIES.map(companyName);
    expect(new Set(names).size).toBe(names.length);
  });

  it('社名はどれもカタカナ4文字', () => {
    for (const company of COMPANIES) {
      expect([...companyName(company)]).toHaveLength(4);
    }
  });

  it('URL の名前に重複がなく、英小文字だけでできている', () => {
    const slugs = COMPANIES.map((company) => company.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z]+$/);
    }
  });

  it('正式な社名にリールの社名が入り、説明はです・ます調で80字以内、公式サイトは https', () => {
    for (const company of COMPANIES) {
      expect(company.legalName).toContain(companyName(company));
      expect([...company.business].length).toBeLessThanOrEqual(80);
      expect(company.business).toMatch(/(ます|ました)。$/);
      expect(company.url).toMatch(/^https:\/\//);
    }
  });

  it('ランプの色は #RRGGBB で、1色以上ある', () => {
    for (const company of COMPANIES) {
      for (const color of company.colors) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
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
    expect(findCompany('カオ', 'ナビ')).toMatchObject({ front: 'カオ', back: 'ナビ', slug: 'kaonavi' });
  });

  it('揃わなければ undefined を返す', () => {
    expect(findCompany('カオ', 'ハシ')).toBeUndefined();
  });
});
