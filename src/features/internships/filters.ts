import {isListingOpen, localDateString, type MatchResult} from '../matching/engine';
import {CANONICAL_SKILLS, type CanonicalSkill} from '../skills/catalog';
import type {CompanyModel, InternshipModel} from '../types';
import {isPaidSalaryType, isValidSalaryAmount, meetsDesiredSalary, type DesiredSalaryFields} from './salary';

/**
 * MVP修正方針 F2 ④ pay filter: '' any, 'paid' paid listings only, 'desired' listings whose pay
 * reaches the student's desired pay (same unit and currency; see meetsDesiredSalary).
 */
export type SalaryFilter = '' | 'paid' | 'desired';
const SALARY_FILTER_VALUES: SalaryFilter[] = ['', 'paid', 'desired'];

export interface InternshipFilterCriteria {
  query: string;
  industry: string;
  location: string;
  workMode: string;
  duration: string;
  experienceRequirement: string;
  /** MVP修正方針 F2 ④: one skill from the catalog, required or preferred by the listing. */
  skillId: string;
  salary: SalaryFilter;
  onlySaved: boolean;
  sortBy: 'match' | 'newest' | 'deadline';
}

export interface EnrichedInternshipItem {
  internship: InternshipModel;
  company: CompanyModel | undefined;
  match?: MatchResult;
  isSaved: boolean;
}

export const DEFAULT_INTERNSHIP_FILTERS: InternshipFilterCriteria = {
  query: '',
  industry: '',
  location: '',
  workMode: '',
  duration: '',
  experienceRequirement: '',
  skillId: '',
  salary: '',
  onlySaved: false,
  sortBy: 'match',
};

const TEXT_FILTER_KEYS = ['query', 'industry', 'location', 'workMode', 'duration', 'experienceRequirement', 'skillId'] as const;
const SORT_VALUES: InternshipFilterCriteria['sortBy'][] = ['match', 'newest', 'deadline'];

/** Reads search criteria from URL query params (so filters survive detail-page round trips). */
export function filtersFromSearchParams(params: URLSearchParams): InternshipFilterCriteria {
  const next: InternshipFilterCriteria = {...DEFAULT_INTERNSHIP_FILTERS};
  for (const key of TEXT_FILTER_KEYS) {
    const value = params.get(key);
    if (value) next[key] = value.slice(0, 200);
  }
  next.onlySaved = params.get('onlySaved') === '1';
  const sort = params.get('sortBy') as InternshipFilterCriteria['sortBy'] | null;
  if (sort && SORT_VALUES.includes(sort)) next.sortBy = sort;
  const salary = params.get('salary') as SalaryFilter | null;
  if (salary && SALARY_FILTER_VALUES.includes(salary)) next.salary = salary;
  return next;
}

/** Writes only non-default criteria, keeping the URL short and stable. */
export function filtersToSearchParams(criteria: InternshipFilterCriteria): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of TEXT_FILTER_KEYS) {
    if (criteria[key]) params.set(key, criteria[key]);
  }
  if (criteria.salary) params.set('salary', criteria.salary);
  if (criteria.onlySaved) params.set('onlySaved', '1');
  if (criteria.sortBy !== DEFAULT_INTERNSHIP_FILTERS.sortBy) params.set('sortBy', criteria.sortBy);
  return params;
}

/**
 * Filters to OPEN listings only (published and deadline not passed in the local
 * calendar, decision D2) and sorts. Closed/draft/expired listings never appear in search.
 */
export function filterAndSortInternships(
  items: EnrichedInternshipItem[],
  criteria: InternshipFilterCriteria,
  skillsCatalog: CanonicalSkill[] = CANONICAL_SKILLS,
  referenceDate: string = localDateString(),
  desiredSalary?: DesiredSalaryFields,
): EnrichedInternshipItem[] {
  const q = criteria.query.trim().toLowerCase();
  const skillMap = new Map(skillsCatalog.map(s => [s.id, s]));
  // 'desired' without a desired pay in the profile filters nothing (the UI disables the option).
  const salaryFilter: SalaryFilter =
    criteria.salary === 'desired' && !isValidSalaryAmount(desiredSalary?.desiredSalaryMin) ? '' : criteria.salary;

  const filtered = items.filter(({internship, company, isSaved}) => {
    if (!isListingOpen(internship, referenceDate)) return false;
    if (criteria.onlySaved && !isSaved) return false;
    if (criteria.industry && internship.industry !== criteria.industry) return false;
    if (criteria.location && internship.location !== criteria.location) return false;
    if (criteria.workMode && internship.workMode !== criteria.workMode) return false;
    if (criteria.duration && internship.duration !== criteria.duration) return false;
    if (criteria.experienceRequirement && internship.experienceRequirement !== criteria.experienceRequirement) {
      return false;
    }
    if (criteria.skillId && !internship.skills.some(req => req.skillId === criteria.skillId)) return false;
    if (salaryFilter === 'paid' && !(isPaidSalaryType(internship.salaryType) && isValidSalaryAmount(internship.salaryMin))) {
      return false;
    }
    if (salaryFilter === 'desired' && !meetsDesiredSalary(internship, desiredSalary!)) return false;
    if (q) {
      const skillText = internship.skills
        .map(req => {
          const sk = skillMap.get(req.skillId);
          return sk ? `${sk.slug} ${sk.labelJa} ${sk.labelVi} ${sk.aliases.join(' ')}` : '';
        })
        .join(' ');
      const haystack = `${internship.title} ${internship.description} ${company?.name || ''} ${skillText}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (criteria.sortBy === 'match') {
      const scoreA = a.match?.score ?? -1;
      const scoreB = b.match?.score ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
    } else if (criteria.sortBy === 'deadline') {
      const da = a.internship.applicationDeadline || '9999-12-31';
      const db = b.internship.applicationDeadline || '9999-12-31';
      if (da !== db) return da < db ? -1 : 1;
    }
    const ta = a.internship.updatedAt || a.internship.createdAt;
    const tb = b.internship.updatedAt || b.internship.createdAt;
    if (ta !== tb) return tb < ta ? -1 : 1;
    return a.internship.id < b.internship.id ? -1 : a.internship.id > b.internship.id ? 1 : 0;
  });
}
