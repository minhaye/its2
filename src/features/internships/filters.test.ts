import {describe, expect, it} from 'vitest';
import type {MatchResult} from '../matching/engine';
import {SKILL_IDS} from '../skills/catalog';
import type {CompanyModel, InternshipModel} from '../types';
import {
  DEFAULT_INTERNSHIP_FILTERS,
  filterAndSortInternships,
  filtersFromSearchParams,
  filtersToSearchParams,
  type EnrichedInternshipItem,
  type InternshipFilterCriteria,
} from './filters';

const TODAY = '2026-12-12';

function company(id: string, name: string): CompanyModel {
  return {
    id,
    name,
    logoUrl: '',
    industry: 'web_software',
    sizeBand: '',
    location: 'hanoi',
    address: '',
    websiteUrl: '',
    description: '',
    workEnvironment: '',
    cultureTags: [],
    products: '',
    businessContent: '',
    mentorSystem: '',
    selectionSteps: [],
    contactMethod: '',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

function listing(id: string, patch: Partial<InternshipModel> = {}): InternshipModel {
  return {
    id,
    companyId: 'c1',
    title: `Listing ${id}`,
    industry: 'web_software',
    description: 'Build web screens',
    responsibilities: '',
    evaluationCriteria: '',
    experienceRequirement: 'none',
    workMode: 'online',
    location: 'hanoi',
    duration: '3months',
    weeklyHoursMin: 10,
    weeklyHoursMax: 20,
    scheduleNotes: '',
    benefits: '',
    allowanceInfo: '',
    salaryType: 'undisclosed',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'VND',
    applicationDeadline: '2027-01-31',
    presentationDate: '',
    presentationLocation: '',
    status: 'published',
    skills: [],
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...patch,
  };
}

function item(internship: InternshipModel, opts: {score?: number | null; saved?: boolean; companyName?: string} = {}): EnrichedInternshipItem {
  return {
    internship,
    company: company(internship.companyId, opts.companyName || 'Sakura Tech'),
    match: opts.score === undefined ? undefined : ({score: opts.score} as MatchResult),
    isSaved: Boolean(opts.saved),
  };
}

function run(items: EnrichedInternshipItem[], patch: Partial<InternshipFilterCriteria> = {}) {
  return filterAndSortInternships(items, {...DEFAULT_INTERNSHIP_FILTERS, ...patch}, undefined, TODAY).map(
    r => r.internship.id,
  );
}

describe('filterAndSortInternships', () => {
  it('shows only open listings: excludes draft, closed and expired (deadline day itself is open)', () => {
    const items = [
      item(listing('open')),
      item(listing('draft', {status: 'draft'})),
      item(listing('closed', {status: 'closed'})),
      item(listing('expired', {applicationDeadline: '2026-12-11'})),
      item(listing('today', {applicationDeadline: TODAY})),
      item(listing('nodeadline', {applicationDeadline: ''})),
    ];
    expect(run(items).sort()).toEqual(['nodeadline', 'open', 'today']);
  });

  it('applies each select filter', () => {
    const items = [
      item(listing('a', {industry: 'data_ai'})),
      item(listing('b', {location: 'remote'})),
      item(listing('c', {workMode: 'offline'})),
      item(listing('d', {duration: '6months+'})),
      item(listing('e', {experienceRequirement: 'project'})),
    ];
    expect(run(items, {industry: 'data_ai'})).toEqual(['a']);
    expect(run(items, {location: 'remote'})).toEqual(['b']);
    expect(run(items, {workMode: 'offline'})).toEqual(['c']);
    expect(run(items, {duration: '6months+'})).toEqual(['d']);
    expect(run(items, {experienceRequirement: 'project'})).toEqual(['e']);
  });

  it('matches the keyword against company name, skill aliases and Vietnamese labels', () => {
    const items = [
      item(listing('react', {skills: [{skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 1}]})),
      item(listing('sql', {skills: [{skillId: '00000000-0000-4000-8000-000000000111', importance: 'preferred', minLevel: 1}]})),
      item(listing('other', {companyId: 'c2'}), {companyName: 'Mirai Systems'}),
    ];
    expect(run(items, {query: 'mirai'})).toEqual(['other']);
    expect(run(items, {query: 'reactjs'})).toEqual(['react']);
    expect(run(items, {query: 'cơ sở dữ liệu'})).toEqual(['sql']);
    expect(run(items, {query: 'nothing-matches-this'})).toEqual([]);
  });

  it('filters by a required or preferred specialist skill (MVP修正方針 F2 ④)', () => {
    const items = [
      item(listing('required', {skills: [{skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 2}]})),
      item(listing('preferred', {skills: [{skillId: SKILL_IDS.REACT, importance: 'preferred', minLevel: 1}]})),
      item(listing('other', {skills: [{skillId: SKILL_IDS.FLUTTER, importance: 'required', minLevel: 1}]})),
      item(listing('none')),
    ];
    expect(run(items, {skillId: SKILL_IDS.REACT}).sort()).toEqual(['preferred', 'required']);
    expect(run(items, {skillId: SKILL_IDS.FLUTTER})).toEqual(['other']);
    expect(run(items, {skillId: SKILL_IDS.HORENSO})).toEqual([]);
  });

  it('filters by pay: paid listings only, or at or above the desired pay (MVP修正方針 F2 ④)', () => {
    const items = [
      item(listing('undisclosed')),
      item(listing('unpaid', {salaryType: 'unpaid'})),
      item(listing('m3', {salaryType: 'monthly', salaryMin: 3_000_000})),
      item(listing('m3to5', {salaryType: 'monthly', salaryMin: 3_000_000, salaryMax: 5_000_000})),
      item(listing('m4', {salaryType: 'monthly', salaryMin: 4_000_000})),
      item(listing('hourly', {salaryType: 'hourly', salaryMin: 50_000})),
      item(listing('jpy', {salaryType: 'monthly', salaryMin: 200_000, salaryCurrency: 'JPY'})),
      // Incomplete data (paid type without an amount) is not treated as paid.
      item(listing('broken', {salaryType: 'monthly', salaryMin: null})),
    ];
    expect(run(items, {salary: 'paid'}).sort()).toEqual(['hourly', 'jpy', 'm3', 'm3to5', 'm4']);

    const desired = {desiredSalaryMin: 4_000_000, desiredSalaryUnit: 'monthly', desiredSalaryCurrency: 'VND'} as const;
    const byDesired = (d: typeof desired | undefined) =>
      filterAndSortInternships(items, {...DEFAULT_INTERNSHIP_FILTERS, salary: 'desired'}, undefined, TODAY, d)
        .map(r => r.internship.id)
        .sort();
    expect(byDesired(desired)).toEqual(['m3to5', 'm4']);
    // No desired pay in the profile: the option filters nothing (the UI disables it).
    expect(byDesired(undefined)).toHaveLength(items.length);
    expect(byDesired({...desired, desiredSalaryMin: null as never})).toHaveLength(items.length);
  });

  it('filters to saved listings only', () => {
    const items = [item(listing('a'), {saved: true}), item(listing('b'))];
    expect(run(items, {onlySaved: true})).toEqual(['a']);
  });

  it('sorts by match, newest and deadline (no deadline last)', () => {
    const items = [
      item(listing('low', {applicationDeadline: '2027-03-01', updatedAt: '2026-12-03T00:00:00Z'}), {score: 40}),
      item(listing('high', {applicationDeadline: '', updatedAt: '2026-12-01T00:00:00Z'}), {score: 90}),
      item(listing('mid', {applicationDeadline: '2026-12-20', updatedAt: '2026-12-02T00:00:00Z'}), {score: 60}),
    ];
    expect(run(items, {sortBy: 'match'})).toEqual(['high', 'mid', 'low']);
    expect(run(items, {sortBy: 'newest'})).toEqual(['low', 'mid', 'high']);
    expect(run(items, {sortBy: 'deadline'})).toEqual(['mid', 'low', 'high']);
  });
});

describe('search filter URL params', () => {
  it('round-trips non-default criteria and ignores unknown sort values', () => {
    const criteria: InternshipFilterCriteria = {
      ...DEFAULT_INTERNSHIP_FILTERS,
      query: 'React',
      location: 'hanoi',
      onlySaved: true,
      sortBy: 'deadline',
    };
    const params = filtersToSearchParams(criteria);
    expect(params.toString()).toBe('query=React&location=hanoi&onlySaved=1&sortBy=deadline');
    expect(filtersFromSearchParams(params)).toEqual(criteria);
    expect(filtersFromSearchParams(new URLSearchParams('sortBy=evil'))).toEqual(DEFAULT_INTERNSHIP_FILTERS);
    expect(filtersToSearchParams(DEFAULT_INTERNSHIP_FILTERS).toString()).toBe('');
  });

  it('keeps the skill and pay filters in the URL and ignores unknown pay values', () => {
    const criteria: InternshipFilterCriteria = {...DEFAULT_INTERNSHIP_FILTERS, skillId: SKILL_IDS.REACT, salary: 'desired'};
    const params = filtersToSearchParams(criteria);
    expect(params.get('skillId')).toBe(SKILL_IDS.REACT);
    expect(params.get('salary')).toBe('desired');
    expect(filtersFromSearchParams(params)).toEqual(criteria);
    expect(filtersFromSearchParams(new URLSearchParams('salary=yearly'))).toEqual(DEFAULT_INTERNSHIP_FILTERS);
    expect(filtersFromSearchParams(new URLSearchParams('salary=paid')).salary).toBe('paid');
  });
});
