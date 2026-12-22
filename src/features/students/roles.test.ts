import {describe, expect, it} from 'vitest';
import {combineRoles, getRoleLabel, parseCustomRoles, roleSearchTerms, splitStoredRoles} from './roles';
import {PROFILE_TEMPLATES} from './templates';
import {
  COMPANY_SIZE_OPTIONS,
  getCompanySizeLabel,
  groupBySkillCategory,
  skillGroupOf,
} from '../skills/catalog';

describe('desired roles (interview 2, F1 ④)', () => {
  it('stores keys in option order, then custom roles, without duplicates', () => {
    expect(combineRoles(['uiux', 'frontend'], 'ゲーム開発、frontend; 組み込み開発')).toEqual([
      'frontend',
      'uiux',
      'ゲーム開発',
      '組み込み開発',
    ]);
    expect(combineRoles([], '')).toEqual([]);
  });

  it('splits stored roles back into keys and custom text', () => {
    expect(splitStoredRoles(['frontend', 'ゲーム開発', 'qa'])).toEqual({keys: ['frontend', 'qa'], custom: ['ゲーム開発']});
    expect(parseCustomRoles(' a ，b、、c ')).toEqual(['a', 'b', 'c']);
  });

  it('maps legacy free text that equals a predefined label to its key', () => {
    expect(splitStoredRoles(['フロントエンドエンジニア', 'Web開発インターン', 'Nhà thiết kế UI/UX'])).toEqual({
      keys: ['frontend', 'uiux'],
      custom: ['Web開発インターン'],
    });
  });

  it('translates predefined roles and shows custom roles as written', () => {
    expect(getRoleLabel('qa', 'ja')).toBe('QA・テストエンジニア');
    expect(getRoleLabel('qa', 'vi')).toBe('Kỹ sư kiểm thử (QA/Tester)');
    expect(getRoleLabel('ゲーム開発', 'vi')).toBe('ゲーム開発');
    expect(roleSearchTerms('frontend')).toContain('フロントエンド');
    expect(roleSearchTerms('ゲーム開発')).toEqual(['ゲーム開発']);
  });

  it('profile templates only use predefined role keys', () => {
    for (const template of PROFILE_TEMPLATES) {
      expect(splitStoredRoles(template.desiredRoles).custom).toEqual([]);
    }
  });
});

describe('skill groups (interview 2, F1 ②)', () => {
  it('puts hard skill categories before soft skills and keeps input order', () => {
    const items = [
      {id: 'teamwork', category: 'soft'},
      {id: 'react', category: 'frontend'},
      {id: 'japanese', category: 'language'},
      {id: 'html', category: 'frontend'},
      {id: 'mystery', category: 'unknown-category'},
    ];
    const sections = groupBySkillCategory(items, item => item.category);
    expect(sections.map(section => section.group)).toEqual(['hard', 'soft']);
    expect(sections[0].categories.map(c => c.category)).toEqual(['frontend', 'general', 'language']);
    expect(sections[0].categories[0].items.map(item => item.id)).toEqual(['react', 'html']);
    expect(sections[0].categories[1].items.map(item => item.id)).toEqual(['mystery']);
    expect(sections[1].categories[0].items.map(item => item.id)).toEqual(['teamwork']);
  });

  it('classifies only soft skills as soft', () => {
    expect(skillGroupOf('soft')).toBe('soft');
    expect(skillGroupOf('language')).toBe('hard');
    expect(skillGroupOf(undefined)).toBe('hard');
  });
});

describe('company size bands', () => {
  it('shows a localized label for a known band and a legacy free-text value as entered', () => {
    expect(COMPANY_SIZE_OPTIONS.map(option => option.value)).toContain('51-100');
    expect(getCompanySizeLabel('51-100', 'ja')).toBe('51〜100名');
    expect(getCompanySizeLabel('51-100', 'vi')).toBe('51–100 nhân sự');
    expect(getCompanySizeLabel('約80名', 'vi')).toBe('約80名');
  });
});
