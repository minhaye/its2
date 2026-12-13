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
});
