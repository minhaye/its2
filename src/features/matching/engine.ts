import type {
  AchievementModel,
  InternshipModel,
  InternshipSkillReq,
  ProjectModel,
  StudentProfileModel,
  StudentSkillItem,
} from '../types';
import {roleSearchTerms} from '../students/roles';

/**
 * Matching engine (MVP spec Task 09). The score is a portfolio-fit indicator for
 * reference only, NOT a hiring probability and never a reason to auto-reject.
 *
 * Score formula (Task 09 ③④), and nothing else:
 *   points per required/preferred skill: evidenced = 1, self-declared only = 0.5, missing = 0
 *   weight: required = 2, preferred = 1; each skill is counted once
 *   score (%) = round( sum(points × weight) / sum(weight) × 100 )
 *
 * "Evidenced" (Task 06 ④) = the skill is linked to at least one project that has BOTH a
 * personal contribution and a result/outcome description. It does not mean the skill was
 * independently verified. Skills linked only to achievements, or to projects missing the
 * contribution/result text, count as self-declared.
 *
 * Location, period, work mode, weekly hours, experience and availability are compared and
 * reported SEPARATELY as unmet conditions (Task 09 ⑤); they never change the score.
 * A listing without skill requirements, or a student without any skill data, gets no
 * score (Task 09 ⑦ / Task 10 ⑦): `score === null`, eligibility 'insufficient_data'.
 */

/**
 * Eligibility is informational (the score is never used to block anyone):
 * - eligible: listing open, every required skill matched (evidenced or declared) at the
 *   listing's minimum level, and listing-side requirements (experience, weekly hours) met.
 * - partial: listing open, but a required skill is missing / below the minimum level, or a
 *   listing-side requirement is unmet. The student may still apply.
 * - ineligible: the listing cannot be applied to now (not published or deadline passed).
 * - insufficient_data: no score can be computed (see `insufficientReason`).
 */
export type EligibilityStatus = 'eligible' | 'partial' | 'ineligible' | 'insufficient_data';

export type ConditionMismatchCode =
  | 'work_mode_mismatch'
  | 'location_mismatch'
  | 'duration_mismatch'
  | 'weekly_hours_mismatch'
  | 'experience_gap'
  | 'deadline_passed'
  | 'not_published'
  | 'availability_mismatch'
  | 'insufficient_profile_data';

export type MatchReasonCode =
  | 'insufficient_profile_data'
  | 'matched_evidenced_skills'
  | 'matched_declared_skills'
  | 'missing_required_skills'
  | 'missing_preferred_skills'
  | 'conditions_aligned'
  | 'conditions_not_set'
  | 'unmet_conditions'
  | 'below_min_level'
  | 'no_skill_requirements'
  | 'industry_interest_match'
  | 'desired_role_match';

export type MatchNextActionCode =
  | 'complete_profile'
  | 'build_missing_skills'
  | 'add_project_evidence'
  | 'complete_project_details'
  | 'review_conditions'
  | 'ready_to_apply'
  | 'apply_with_learning_plan'
  | 'raise_skill_level';

/** Why no score was computed. */
export type InsufficientDataReason = 'no_profile_skills' | 'no_listing_skills';

export type SkillEvidenceStatus = 'evidenced' | 'declared' | 'missing';

export interface MatchedSkillDetail {
  skillId: string;
  importance: 'required' | 'preferred';
  evidenced: boolean;
  /** Projects that qualify as evidence (contribution AND result filled in). */
  projectIds: string[];
  /** Linked achievements (shown as supporting material; they do not make a skill evidenced). */
  achievementIds: string[];
  /** Linked projects that do NOT yet qualify as evidence (missing contribution or result). */
  incompleteProjectIds: string[];
  /** Student's self-declared level, when the skill is in their skill list. */
  selfLevel?: number;
  /** Listing's minimum level for this skill (1 = no specific level). */
  minLevel?: number;
  /** True when selfLevel is known and lower than minLevel (informational; no score effect). */
  belowMinLevel?: boolean;
}

export interface BelowMinLevelSkill {
  skillId: string;
  importance: 'required' | 'preferred';
  selfLevel: number;
  minLevel: number;
}

/** One line of the Task 09 score: points × weight for a single listing skill. */
export interface SkillScoreItem {
  skillId: string;
  importance: 'required' | 'preferred';
  weight: number;
  status: SkillEvidenceStatus;
  points: number;
}

export interface MatchReason {
  code: MatchReasonCode;
  count?: number;
  skillIds?: string[];
  conditions?: ConditionMismatchCode[];
}

export interface MatchNextAction {
  code: MatchNextActionCode;
  priority: 'high' | 'medium' | 'low';
  skillIds?: string[];
  conditions?: ConditionMismatchCode[];
  /** complete_project_details: projects to complete (add contribution and result). */
  projectIds?: string[];
}

export interface MatchResult {
  studentId: string;
  internshipId: string;
  companyId: string;
  algorithmVersion: 'phase2-v2';
  /** Task 09 score (0..100) or null when there is not enough data. */
  score: number | null;
  /** Same value as `score` when it exists, otherwise 0 (kept for existing UI). */
  skillScore: number;
  /** sum(points × weight) of the Task 09 formula. */
  earnedWeight: number;
  /** sum(weight) of the Task 09 formula (0 when the listing has no skill requirements). */
  totalWeight: number;
  /** Per-skill breakdown of the score (explains the number, Task 10 ⑤). */
  skillBreakdown: SkillScoreItem[];
  /** Share of matched skills that are evidenced (informational). */
  evidenceRatio: number;
  /** Share of compared conditions that are met (informational; NOT part of the score). */
  conditionScore: number;
  eligibility: EligibilityStatus;
  /** Set whenever score is null. */
  insufficientReason: InsufficientDataReason | null;
  matchedSkills: MatchedSkillDetail[];
  unverifiedMatchedSkills: string[];
  missingRequiredSkillIds: string[];
  missingPreferredSkillIds: string[];
  unmetConditions: ConditionMismatchCode[];
  /** True when no real condition is unmet ('insufficient_profile_data' is ignored). */
  conditionsSatisfied: boolean;
  /** Matched skills whose declared level is below the listing's minLevel (informational). */
  belowMinLevelSkills: BelowMinLevelSkill[];
  /** False when the listing defines no skill requirements (score is then null). */
  hasSkillRequirements: boolean;
  /** The listing industry is one of the student's desired industries (informational). */
  industryInterest: boolean;
  /** A desired role of the student appears in the listing title (informational). */
  desiredRoleMatch: boolean;
  reasons: MatchReason[];
  nextActions: MatchNextAction[];
}

export interface ComputeMatchInput {
  student: StudentProfileModel;
  studentSkills: StudentSkillItem[];
  projects: ProjectModel[];
  achievements: AchievementModel[];
  internship: InternshipModel;
  /** "Today" as YYYY-MM-DD in LOCAL time. Defaults to localDateString(). Inject for tests. */
  referenceDate?: string;
}

/** Task 09 ③: points by evidence status. */
export const SKILL_POINTS: Record<SkillEvidenceStatus, number> = {evidenced: 1, declared: 0.5, missing: 0};
/** Task 09 ③: weight by importance. */
export const SKILL_WEIGHTS: Record<'required' | 'preferred', number> = {required: 2, preferred: 1};

/** Formats a date as YYYY-MM-DD using the LOCAL calendar date (not UTC). */
/** Local calendar date of a stored value: date-only strings as-is, timestamps converted to local time. */
export function localDatePart(value: string | null | undefined): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? raw.slice(0, 10) : localDateString(date);
}

export function localDateString(date: Date = new Date()): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** True when the listing has a deadline strictly before the reference (local) date. */
export function isDeadlinePassed(
  internship: Pick<InternshipModel, 'applicationDeadline'>,
  referenceDate: string = localDateString(),
): boolean {
  const deadline = (internship.applicationDeadline || '').slice(0, 10);
  return Boolean(deadline) && deadline < referenceDate;
}

/** Listing is visible/applicable: published and deadline not passed (Task 07 ⑤⑥). */
export function isListingOpen(
  internship: Pick<InternshipModel, 'status' | 'applicationDeadline'>,
  referenceDate: string = localDateString(),
): boolean {
  return internship.status === 'published' && !isDeadlinePassed(internship, referenceDate);
}

/**
 * Students may state more availability than a listing's maximum; up to this many
 * extra hours/week is treated as compatible (they can simply work fewer hours).
 * Being BELOW the minimum is never tolerated. Affects only the condition check.
 */
export const WEEKLY_HOURS_OVER_MAX_TOLERANCE = 8;

/**
 * Task 06 ④: a project is skill evidence only when it describes the student's personal
 * contribution AND a concrete result/outcome.
 */
export function isProjectEvidence(project: Pick<ProjectModel, 'personalContribution' | 'impactOrOutcome'>): boolean {
  return Boolean((project.personalContribution || '').trim() && (project.impactOrOutcome || '').trim());
}

export interface StudentSkillEvidenceSummary {
  /** Every skill the student claims: declared in the profile or linked to a project/achievement. */
  declaredSkillIds: string[];
  /** Skills linked to at least one qualifying project (isProjectEvidence). */
  evidencedSkillIds: string[];
  /** declaredSkillIds minus evidencedSkillIds. */
  declaredOnlySkillIds: string[];
  /** Qualifying (evidence) projects per skill. */
  projectIdsBySkill: Record<string, string[]>;
  /** Linked projects per skill that are missing contribution or result. */
  incompleteProjectIdsBySkill: Record<string, string[]>;
  /** Projects linked to skills that are missing contribution or result (Task 06 ⑦ guidance). */
  incompleteProjectIds: string[];
  /** Linked achievements per skill (supporting material, not evidence by definition). */
  achievementIdsBySkill: Record<string, string[]>;
}

function pushUnique(map: Record<string, string[]>, key: string, value: string): void {
  if (!map[key]) map[key] = [];
  if (!map[key].includes(value)) map[key].push(value);
}

export function summarizeStudentSkillEvidence(
  studentSkills: StudentSkillItem[],
  projects: ProjectModel[],
  achievements: AchievementModel[],
): StudentSkillEvidenceSummary {
  const projectIdsBySkill: Record<string, string[]> = {};
  const incompleteProjectIdsBySkill: Record<string, string[]> = {};
  const achievementIdsBySkill: Record<string, string[]> = {};
  const declaredSet = new Set<string>();
  const evidencedSet = new Set<string>();
  const incompleteProjects = new Set<string>();

  for (const s of studentSkills) {
    declaredSet.add(s.skillId);
  }
  for (const project of projects) {
    const qualifies = isProjectEvidence(project);
    for (const skillId of project.skillIds) {
      declaredSet.add(skillId);
      if (qualifies) {
        pushUnique(projectIdsBySkill, skillId, project.id);
        evidencedSet.add(skillId);
      } else {
        pushUnique(incompleteProjectIdsBySkill, skillId, project.id);
        incompleteProjects.add(project.id);
      }
    }
  }
  for (const ach of achievements) {
    for (const skillId of ach.skillIds) {
      declaredSet.add(skillId);
      pushUnique(achievementIdsBySkill, skillId, ach.id);
    }
  }

  const declaredSkillIds = Array.from(declaredSet);
  const evidencedSkillIds = Array.from(evidencedSet);
  const declaredOnlySkillIds = declaredSkillIds.filter(id => !evidencedSet.has(id));

  return {
    declaredSkillIds,
    evidencedSkillIds,
    declaredOnlySkillIds,
    projectIdsBySkill,
    incompleteProjectIdsBySkill,
    incompleteProjectIds: Array.from(incompleteProjects),
    achievementIdsBySkill,
  };
}

/** True when the student has any skill information (declared or linked). Without it there is no score. */
export function hasSkillData(
  studentSkills: StudentSkillItem[],
  projects: ProjectModel[],
  achievements: AchievementModel[],
): boolean {
  return (
    studentSkills.length > 0 ||
    projects.some(p => p.skillIds.length > 0) ||
    achievements.some(a => a.skillIds.length > 0)
  );
}

/**
 * Approximate experience check from portfolio data (documented heuristics):
 * - coursework: any project or achievement, or at least 2 declared skills.
 * - project: at least one project.
 * - prior_intern: the schema has no "internship" achievement category, so this is
 *   approximated by 2+ projects or an activity/hackathon achievement.
 */
function satisfiesExperience(
  requirement: InternshipModel['experienceRequirement'],
  studentSkills: StudentSkillItem[],
  projects: ProjectModel[],
  achievements: AchievementModel[],
): boolean {
  switch (requirement) {
    case 'none':
      return true;
    case 'coursework':
      return projects.length >= 1 || achievements.length >= 1 || studentSkills.length >= 2;
    case 'project':
      return projects.length >= 1;
    case 'prior_intern':
      return (
        projects.length >= 2 ||
        achievements.some(a => a.category === 'activity' || a.category === 'hackathon')
      );
    default:
      return true;
  }
}

/** Each skill counted once (Task 09 ③): a duplicate keeps 'required' and the higher minimum level. */
function uniqueSkillRequirements(skills: InternshipSkillReq[]): InternshipSkillReq[] {
  const bySkill = new Map<string, InternshipSkillReq>();
  for (const req of skills) {
    const prev = bySkill.get(req.skillId);
    if (!prev) {
      bySkill.set(req.skillId, {...req});
      continue;
    }
    bySkill.set(req.skillId, {
      skillId: req.skillId,
      importance: prev.importance === 'required' || req.importance === 'required' ? 'required' : 'preferred',
      minLevel: Math.max(Number(prev.minLevel) || 1, Number(req.minLevel) || 1),
    });
  }
  return Array.from(bySkill.values());
}

interface ConditionCheck {
  unmet: ConditionMismatchCode[];
  checks: number;
  passes: number;
}

/** True when the student entered at least one internship condition that Task 09 ⑤ compares. */
export function hasConditionPreferences(student: StudentProfileModel): boolean {
  return (
    student.preferredWorkModes.length > 0 ||
    student.preferredLocations.length > 0 ||
    Boolean(student.durationPreference) ||
    student.weeklyHours != null ||
    Boolean((student.availableFrom || '').trim())
  );
}

/**
 * Task 10 ⑦: the reason shown when no listing condition is unmet. With no internship conditions
 * entered there is nothing to compare, so say so instead of claiming the conditions match.
 * conditionsSatisfied and the score do not depend on it.
 */
function conditionsCheckedReason(student: StudentProfileModel): MatchReason {
  return {code: hasConditionPreferences(student) ? 'conditions_aligned' : 'conditions_not_set'};
}

/** Task 09 ⑤: compares conditions; the result is reported separately and never changes the score. */
function checkConditions(
  student: StudentProfileModel,
  studentSkills: StudentSkillItem[],
  projects: ProjectModel[],
  achievements: AchievementModel[],
  internship: InternshipModel,
): ConditionCheck {
  const unmet: ConditionMismatchCode[] = [];
  let checks = 0;
  let passes = 0;
  const check = (ok: boolean, code: ConditionMismatchCode) => {
    checks += 1;
    if (ok) passes += 1;
    else unmet.push(code);
  };

  check(
    student.preferredWorkModes.length === 0 || student.preferredWorkModes.includes(internship.workMode),
    'work_mode_mismatch',
  );
  check(
    internship.workMode === 'online' ||
      internship.location === 'remote' ||
      !internship.location ||
      student.preferredLocations.length === 0 ||
      student.preferredLocations.includes(internship.location),
    'location_mismatch',
  );
  check(
    !student.durationPreference ||
      student.durationPreference === 'flexible' ||
      internship.duration === 'flexible' ||
      student.durationPreference === internship.duration,
    'duration_mismatch',
  );
  check(
    student.weeklyHours == null ||
      ((internship.weeklyHoursMin == null || student.weeklyHours >= internship.weeklyHoursMin) &&
        (internship.weeklyHoursMax == null ||
          student.weeklyHours <= internship.weeklyHoursMax + WEEKLY_HOURS_OVER_MAX_TOLERANCE)),
    'weekly_hours_mismatch',
  );
  check(
    satisfiesExperience(internship.experienceRequirement, studentSkills, projects, achievements),
    'experience_gap',
  );
  // Availability: only when both dates are known. A student who becomes available after
  // the final presentation date cannot take part.
  const availableFrom = (student.availableFrom || '').slice(0, 10);
  const presentationDate = localDatePart(internship.presentationDate);
  if (availableFrom && presentationDate) {
    check(availableFrom <= presentationDate, 'availability_mismatch');
  }
  return {unmet, checks, passes};
}

/** Conditions the student cannot fix themselves (listing state). */
const LISTING_STATE_CONDITIONS: ConditionMismatchCode[] = ['not_published', 'deadline_passed'];

function realUnmetConditions(conditions: ConditionMismatchCode[]): ConditionMismatchCode[] {
  return conditions.filter(c => c !== 'insufficient_profile_data');
}

export function computeMatch(input: ComputeMatchInput): MatchResult {
  const {student, studentSkills, projects, achievements, internship} = input;
  const referenceDate = input.referenceDate || localDateString();
  const industryInterest = Boolean(
    internship.industry && student.desiredIndustries.includes(internship.industry),
  );
  const desiredRoleMatch = matchesDesiredRole(student.desiredRoles, internship.title);
  const requirements = uniqueSkillRequirements(internship.skills);
  const hasSkillRequirements = requirements.length > 0;
  const profileHasSkills = hasSkillData(studentSkills, projects, achievements);

  // Conditions (shown separately; never part of the score).
  const conditions = checkConditions(student, studentSkills, projects, achievements, internship);
  const deadlinePassed = isDeadlinePassed(internship, referenceDate);
  const notPublished = internship.status !== 'published';
  const listingOpen = !deadlinePassed && !notPublished;
  const unmetConditions: ConditionMismatchCode[] = [...conditions.unmet];
  if (deadlinePassed) unmetConditions.push('deadline_passed');
  if (notPublished) unmetConditions.push('not_published');
  const conditionScore = Math.round((conditions.passes / Math.max(1, conditions.checks)) * 100);
  const actionableConditions = unmetConditions.filter(c => !LISTING_STATE_CONDITIONS.includes(c));

  const base = {
    studentId: student.userId,
    internshipId: internship.id,
    companyId: internship.companyId,
    algorithmVersion: 'phase2-v2' as const,
    conditionScore,
    hasSkillRequirements,
    industryInterest,
    desiredRoleMatch,
  };

  // Task 10 ⑦: without any skill data on the student side there is no basis for a score
  // or skill advice; the only suggestion is to complete the profile.
  if (!profileHasSkills) {
    const unmet: ConditionMismatchCode[] = ['insufficient_profile_data', ...unmetConditions];
    return {
      ...base,
      score: null,
      skillScore: 0,
      earnedWeight: 0,
      totalWeight: requirements.reduce((sum, r) => sum + SKILL_WEIGHTS[r.importance], 0),
      skillBreakdown: [],
      evidenceRatio: 0,
      eligibility: listingOpen ? 'insufficient_data' : 'ineligible',
      insufficientReason: 'no_profile_skills',
      matchedSkills: [],
      unverifiedMatchedSkills: [],
      missingRequiredSkillIds: requirements.filter(s => s.importance === 'required').map(s => s.skillId),
      missingPreferredSkillIds: requirements.filter(s => s.importance === 'preferred').map(s => s.skillId),
      unmetConditions: unmet,
      conditionsSatisfied: realUnmetConditions(unmet).length === 0,
      belowMinLevelSkills: [],
      // Conditions are compared even without skill data (same rule as below).
      reasons: [
        {code: 'insufficient_profile_data'},
        ...(realUnmetConditions(unmet).length === 0 ? [conditionsCheckedReason(student)] : []),
      ],
      nextActions: [{code: 'complete_profile', priority: 'high'}],
    };
  }

  const evidenceSummary = summarizeStudentSkillEvidence(studentSkills, projects, achievements);
  const declaredSet = new Set(evidenceSummary.declaredSkillIds);
  const evidencedSet = new Set(evidenceSummary.evidencedSkillIds);
  const selfLevelBySkill = new Map<string, number>();
  for (const s of studentSkills) selfLevelBySkill.set(s.skillId, s.selfLevel);

  const matchedSkills: MatchedSkillDetail[] = [];
  const belowMinLevelSkills: BelowMinLevelSkill[] = [];
  const unverifiedMatchedSkills: string[] = [];
  const missingRequiredSkillIds: string[] = [];
  const missingPreferredSkillIds: string[] = [];
  const skillBreakdown: SkillScoreItem[] = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const req of requirements) {
    const weight = SKILL_WEIGHTS[req.importance];
    const status: SkillEvidenceStatus = evidencedSet.has(req.skillId)
      ? 'evidenced'
      : declaredSet.has(req.skillId)
        ? 'declared'
        : 'missing';
    const points = SKILL_POINTS[status];
    totalWeight += weight;
    earnedWeight += points * weight;
    skillBreakdown.push({skillId: req.skillId, importance: req.importance, weight, status, points});

    if (status === 'missing') {
      if (req.importance === 'required') missingRequiredSkillIds.push(req.skillId);
      else missingPreferredSkillIds.push(req.skillId);
      continue;
    }

    // Level comparison is informational only (no score effect). The level is only known
    // when the student declared the skill in the profile.
    const minLevel = Math.max(1, Math.round(Number(req.minLevel) || 1));
    const selfLevel = selfLevelBySkill.get(req.skillId);
    const belowMinLevel = selfLevel != null && selfLevel < minLevel;
    if (belowMinLevel) {
      belowMinLevelSkills.push({skillId: req.skillId, importance: req.importance, selfLevel, minLevel});
    }
    if (status === 'declared') unverifiedMatchedSkills.push(req.skillId);
    matchedSkills.push({
      skillId: req.skillId,
      importance: req.importance,
      evidenced: status === 'evidenced',
      projectIds: evidenceSummary.projectIdsBySkill[req.skillId] || [],
      achievementIds: evidenceSummary.achievementIdsBySkill[req.skillId] || [],
      incompleteProjectIds: evidenceSummary.incompleteProjectIdsBySkill[req.skillId] || [],
      ...(selfLevel != null ? {selfLevel} : {}),
      minLevel,
      belowMinLevel,
    });
  }

  const score = hasSkillRequirements ? Math.round((earnedWeight / totalWeight) * 100) : null;
  const evidencedMatchedCount = matchedSkills.filter(m => m.evidenced).length;
  const evidenceRatio =
    matchedSkills.length > 0 ? Math.round((evidencedMatchedCount / matchedSkills.length) * 100) : 0;
  const requiredBelowMin = belowMinLevelSkills.filter(b => b.importance === 'required');
  const listingRequirementUnmet =
    unmetConditions.includes('experience_gap') || unmetConditions.includes('weekly_hours_mismatch');
  const conditionsSatisfied = realUnmetConditions(unmetConditions).length === 0;

  let eligibility: EligibilityStatus;
  if (!listingOpen) eligibility = 'ineligible';
  else if (score === null) eligibility = 'insufficient_data';
  else if (missingRequiredSkillIds.length > 0 || requiredBelowMin.length > 0 || listingRequirementUnmet) {
    eligibility = 'partial';
  } else eligibility = 'eligible';

  const reasons: MatchReason[] = [];
  if (!hasSkillRequirements) {
    reasons.push({code: 'no_skill_requirements'});
  } else {
    const evidencedSkillIds = matchedSkills.filter(m => m.evidenced).map(m => m.skillId);
    if (evidencedSkillIds.length > 0) {
      reasons.push({code: 'matched_evidenced_skills', count: evidencedSkillIds.length, skillIds: evidencedSkillIds});
    }
    if (unverifiedMatchedSkills.length > 0) {
      reasons.push({
        code: 'matched_declared_skills',
        count: unverifiedMatchedSkills.length,
        skillIds: unverifiedMatchedSkills,
      });
    }
    if (missingRequiredSkillIds.length > 0) {
      reasons.push({
        code: 'missing_required_skills',
        count: missingRequiredSkillIds.length,
        skillIds: missingRequiredSkillIds,
      });
    }
    if (missingPreferredSkillIds.length > 0) {
      reasons.push({
        code: 'missing_preferred_skills',
        count: missingPreferredSkillIds.length,
        skillIds: missingPreferredSkillIds,
      });
    }
    if (belowMinLevelSkills.length > 0) {
      reasons.push({
        code: 'below_min_level',
        count: belowMinLevelSkills.length,
        skillIds: belowMinLevelSkills.map(b => b.skillId),
      });
    }
  }
  if (industryInterest) reasons.push({code: 'industry_interest_match'});
  if (desiredRoleMatch) reasons.push({code: 'desired_role_match'});
  if (unmetConditions.length === 0) {
    reasons.push(conditionsCheckedReason(student));
  } else {
    reasons.push({code: 'unmet_conditions', conditions: unmetConditions});
  }

  const nextActions: MatchNextAction[] = [];
  if (hasSkillRequirements) {
    if (missingRequiredSkillIds.length > 0) {
      nextActions.push({code: 'build_missing_skills', priority: 'high', skillIds: missingRequiredSkillIds});
    }
    if (belowMinLevelSkills.length > 0) {
      nextActions.push({
        code: 'raise_skill_level',
        priority: requiredBelowMin.length > 0 ? 'high' : 'medium',
        skillIds: belowMinLevelSkills.map(b => b.skillId),
      });
    }
    // Declared-only matches: complete an already linked project, or add new evidence.
    const completable = matchedSkills.filter(m => !m.evidenced && m.incompleteProjectIds.length > 0);
    if (completable.length > 0) {
      nextActions.push({
        code: 'complete_project_details',
        priority: 'medium',
        skillIds: completable.map(m => m.skillId),
        projectIds: Array.from(new Set(completable.flatMap(m => m.incompleteProjectIds))),
      });
    }
    const needEvidence = matchedSkills.filter(m => !m.evidenced && m.incompleteProjectIds.length === 0);
    if (needEvidence.length > 0) {
      nextActions.push({code: 'add_project_evidence', priority: 'medium', skillIds: needEvidence.map(m => m.skillId)});
    }
  }
  if (actionableConditions.length > 0) {
    nextActions.push({code: 'review_conditions', priority: 'medium', conditions: actionableConditions});
  }
  if (listingOpen && score !== null) {
    const skillGap = missingRequiredSkillIds.length > 0 || requiredBelowMin.length > 0;
    if (!skillGap && unmetConditions.length === 0) {
      nextActions.push({code: 'ready_to_apply', priority: 'high'});
    } else if (skillGap && score >= 50) {
      nextActions.push({code: 'apply_with_learning_plan', priority: 'low'});
    }
  }

  return {
    ...base,
    score,
    skillScore: score ?? 0,
    earnedWeight,
    totalWeight,
    skillBreakdown,
    evidenceRatio,
    eligibility,
    insufficientReason: score === null ? 'no_listing_skills' : null,
    matchedSkills,
    unverifiedMatchedSkills,
    missingRequiredSkillIds,
    missingPreferredSkillIds,
    unmetConditions,
    conditionsSatisfied,
    belowMinLevelSkills,
    reasons,
    nextActions,
  };
}

/**
 * Case-insensitive check whether any desired role (>= 2 chars) appears in the listing title.
 * A predefined role key (students/roles.ts) is looked up through its ja / vi / en aliases.
 * This is a 希望条件 signal only; it never changes the score.
 */
function matchesDesiredRole(desiredRoles: string[], title: string): boolean {
  const haystack = (title || '').toLowerCase();
  if (!haystack) return false;
  return desiredRoles.some(role =>
    roleSearchTerms(role.trim()).some(term => {
      const needle = term.trim().toLowerCase();
      return needle.length >= 2 && haystack.includes(needle);
    }),
  );
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Default ordering by score (Task 11 ④): score desc, no-score results last, then more
 * evidenced skills, fewer missing required skills, fewer unmet conditions, then ids
 * (deterministic, locale independent).
 */
export function compareMatchesDescending(a: MatchResult, b: MatchResult): number {
  const scoreA = a.score ?? -1;
  const scoreB = b.score ?? -1;
  if (scoreB !== scoreA) return scoreB - scoreA;
  const evA = a.matchedSkills.filter(m => m.evidenced).length;
  const evB = b.matchedSkills.filter(m => m.evidenced).length;
  if (evB !== evA) return evB - evA;
  if (a.missingRequiredSkillIds.length !== b.missingRequiredSkillIds.length) {
    return a.missingRequiredSkillIds.length - b.missingRequiredSkillIds.length;
  }
  if (a.unmetConditions.length !== b.unmetConditions.length) {
    return a.unmetConditions.length - b.unmetConditions.length;
  }
  return compareIds(a.internshipId, b.internshipId) || compareIds(a.studentId, b.studentId);
}

/**
 * Recommendation ordering (Task 15 ③): listings whose conditions are all satisfied first, then
 * score desc with no-score last within each group, then the compareMatchesDescending
 * tie-breaks. The primary keys are the same as recommendations/engine.ts
 * compareInternshipRecommendations; its later tie-breaks (industry interest, then id) differ.
 */
export function compareRecommendedMatches(a: MatchResult, b: MatchResult): number {
  if (a.conditionsSatisfied !== b.conditionsSatisfied) return a.conditionsSatisfied ? -1 : 1;
  return compareMatchesDescending(a, b);
}

/**
 * Candidate ranking for company search (Task 11 ④⑥): candidates with a score sorted by
 * score desc; candidates without enough data returned separately (deterministic order).
 */
export function rankCandidates<T>(
  items: T[],
  getMatch: (item: T) => MatchResult,
): {ranked: T[]; insufficientData: T[]} {
  const ranked = items
    .filter(item => getMatch(item).score !== null)
    .sort((a, b) => compareMatchesDescending(getMatch(a), getMatch(b)));
  const insufficientData = items
    .filter(item => getMatch(item).score === null)
    .sort((a, b) => compareMatchesDescending(getMatch(a), getMatch(b)));
  return {ranked, insufficientData};
}
