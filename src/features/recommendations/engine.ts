import {
  computeMatch,
  isListingOpen,
  localDateString,
  type MatchResult,
} from '../matching/engine';
import type {
  AchievementModel,
  CompanyModel,
  InternshipModel,
  ProjectModel,
  StudentProfileModel,
  StudentSkillItem,
} from '../types';

/**
 * Profile-based recommendations (MVP spec Task 15). Reuses the Task 09 matching result
 * unchanged (no extra scoring):
 *  ② only published, not-expired listings (local date) are considered;
 *  ③ listings whose internship conditions are all satisfied come first, then score desc;
 *    within each condition group, results without a score (insufficient data) come last;
 *    ties are deterministic.
 */

export interface InternshipRecommendation {
  internship: InternshipModel;
  company: CompanyModel;
  match: MatchResult;
}

export interface CompanyRecommendation {
  company: CompanyModel;
  /**
   * Task 09 score of the company's best-ranked open listing that has a score (null when none
   * has one). It can differ from bestMatch.score when the top listing has no skill requirements.
   */
  companyScore: number | null;
  /** Match of the company's best-ranked open listing; it decides the company's rank. */
  bestMatch: MatchResult;
  /** The company's open listings in recommendation order. */
  recommendedInternships: Array<{
    internship: InternshipModel;
    match: MatchResult;
  }>;
  matchedSkillIds: string[];
  skillsToStrengthen: string[];
  /** True when the student's profile has no skill data, so nothing can be scored (Task 15 ⑧ guidance). */
  sparseProfileFallback: boolean;
  /** The company's industry is one of the student's desired industries (informational tie-break). */
  industryInterest: boolean;
}

export interface ComputeRecommendationsInput {
  student: StudentProfileModel;
  studentSkills: StudentSkillItem[];
  projects: ProjectModel[];
  achievements: AchievementModel[];
  internships: InternshipModel[];
  companies: CompanyModel[];
  /** "Today" as local YYYY-MM-DD; defaults to localDateString(). */
  referenceDate?: string;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Task 15 ③ ordering for listing recommendations: listings whose internship conditions are
 * all satisfied first, then score desc (a listing without a score — no skill requirements —
 * comes last within its condition group). Further keys only break
 * ties (more evidenced skills, fewer missing required skills, desired industry, id).
 */
export function compareInternshipRecommendations(a: InternshipRecommendation, b: InternshipRecommendation): number {
  const ma = a.match;
  const mb = b.match;
  if (ma.conditionsSatisfied !== mb.conditionsSatisfied) return ma.conditionsSatisfied ? -1 : 1;
  if ((ma.score === null) !== (mb.score === null)) return ma.score === null ? 1 : -1;
  // Without scores (insufficient data) skill-based keys have no basis; skip to the tie-breaks.
  if (ma.score !== null && mb.score !== null) {
    if (ma.score !== mb.score) return mb.score - ma.score;
    const evA = ma.matchedSkills.filter(m => m.evidenced).length;
    const evB = mb.matchedSkills.filter(m => m.evidenced).length;
    if (evA !== evB) return evB - evA;
    if (ma.missingRequiredSkillIds.length !== mb.missingRequiredSkillIds.length) {
      return ma.missingRequiredSkillIds.length - mb.missingRequiredSkillIds.length;
    }
  }
  if (ma.industryInterest !== mb.industryInterest) return ma.industryInterest ? -1 : 1;
  return compareStrings(a.internship.id, b.internship.id);
}

/** Open listings only (Task 15 ②), ranked per Task 15 ③. Shared by the dashboard and search. */
export function computeInternshipRecommendations(input: ComputeRecommendationsInput): InternshipRecommendation[] {
  const {student, studentSkills, projects, achievements, internships, companies} = input;
  const referenceDate = input.referenceDate || localDateString();
  const companyMap = new Map(companies.map(c => [c.id, c]));
  const out: InternshipRecommendation[] = [];
  for (const internship of internships) {
    const company = companyMap.get(internship.companyId);
    if (!company || !isListingOpen(internship, referenceDate)) continue;
    out.push({
      internship,
      company,
      match: computeMatch({student, studentSkills, projects, achievements, internship, referenceDate}),
    });
  }
  return out.sort(compareInternshipRecommendations);
}

/**
 * Company-level view of computeInternshipRecommendations: each company is ranked by its
 * best-ranked open listing (same keys). The card's score and skill advice come from the company's
 * best-ranked listings that have a score, so a top listing without skill requirements (no score)
 * does not hide the score and advice of the company's other listings.
 */
export function computeCompanyRecommendations(input: ComputeRecommendationsInput): CompanyRecommendation[] {
  const ranked = computeInternshipRecommendations(input);
  if (!ranked.length) return [];

  const grouped = new Map<string, InternshipRecommendation[]>();
  for (const rec of ranked) {
    const bucket = grouped.get(rec.company.id) || [];
    bucket.push(rec);
    grouped.set(rec.company.id, bucket);
  }

  const recommendations: CompanyRecommendation[] = [];
  for (const entries of grouped.values()) {
    // `ranked` is already sorted, so each bucket is in recommendation order.
    const best = entries[0];
    const company = best.company;
    const industryInterest =
      Boolean(company.industry && input.student.desiredIndustries.includes(company.industry)) ||
      entries.some(e => e.match.industryInterest);

    // Skill score and advice need a score (Task 10 ⑦): use the best-ranked scored listings.
    const scoredEntries = entries.filter(e => e.match.score !== null);
    const matchedSet = new Set<string>();
    const strengthenSet = new Set<string>();
    for (const entry of scoredEntries.slice(0, 2)) {
      for (const m of entry.match.matchedSkills) matchedSet.add(m.skillId);
      for (const id of entry.match.missingRequiredSkillIds) strengthenSet.add(id);
      for (const id of entry.match.unverifiedMatchedSkills) strengthenSet.add(id);
      for (const below of entry.match.belowMinLevelSkills) strengthenSet.add(below.skillId);
    }

    recommendations.push({
      company,
      companyScore: scoredEntries.length ? scoredEntries[0].match.score : null,
      bestMatch: best.match,
      recommendedInternships: entries.map(e => ({internship: e.internship, match: e.match})),
      matchedSkillIds: Array.from(matchedSet),
      skillsToStrengthen: Array.from(strengthenSet),
      sparseProfileFallback: best.match.insufficientReason === 'no_profile_skills',
      industryInterest,
    });
  }

  recommendations.sort((a, b) => {
    // Task 15 ③: condition-satisfying first, then score desc (no score last within the group).
    if (a.bestMatch.conditionsSatisfied !== b.bestMatch.conditionsSatisfied) {
      return a.bestMatch.conditionsSatisfied ? -1 : 1;
    }
    const nullA = a.bestMatch.score === null;
    const nullB = b.bestMatch.score === null;
    if (nullA !== nullB) return nullA ? 1 : -1;
    const ma = a.bestMatch;
    const mb = b.bestMatch;
    if (ma.score !== null && mb.score !== null) {
      if (ma.score !== mb.score) return mb.score - ma.score;
      const evA = ma.matchedSkills.filter(m => m.evidenced).length;
      const evB = mb.matchedSkills.filter(m => m.evidenced).length;
      if (evB !== evA) return evB - evA;
      const missA = ma.missingRequiredSkillIds.length;
      const missB = mb.missingRequiredSkillIds.length;
      if (missA !== missB) return missA - missB;
    }
    if (a.industryInterest !== b.industryInterest) return a.industryInterest ? -1 : 1;
    return compareStrings(a.company.name, b.company.name) || compareStrings(a.company.id, b.company.id);
  });

  return recommendations;
}
