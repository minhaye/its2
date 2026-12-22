import {describe, expect, it} from 'vitest';
import {SKILL_IDS} from '../skills/catalog';
import type {AchievementModel, InternshipModel, ProjectModel, StudentProfileModel, StudentSkillItem} from '../types';
import {
  SKILL_POINTS,
  SKILL_WEIGHTS,
  compareMatchesDescending,
  compareRecommendedMatches,
  computeMatch,
  isDeadlinePassed,
  isListingOpen,
  hasConditionPreferences,
  isProjectEvidence,
  localDatePart,
  localDateString,
  rankCandidates,
  summarizeStudentSkillEvidence,
  type MatchResult,
} from './engine';

const REF = '2026-12-05';
const A = SKILL_IDS.REACT;
const B = SKILL_IDS.TYPESCRIPT;
const C = SKILL_IDS.GIT;

const baseStudent: StudentProfileModel = {
  userId: 'stu-1',
  fullName: 'Test Student',
  avatarUrl: '',
  university: 'Tech Univ',
  major: 'CS',
  academicYear: '3年',
  careerGoal: 'Frontend',
  bio: '',
  desiredRoles: ['Frontend'],
  desiredIndustries: ['web_software'],
  preferredLocations: ['hanoi'],
  preferredWorkModes: ['hybrid', 'online'],
  availableFrom: '',
  durationPreference: '3months',
  weeklyHours: 24,
  scheduleNotes: '',
  desiredSalaryMin: null,
  desiredSalaryUnit: 'monthly',
  desiredSalaryCurrency: 'VND',
  portfolioVisibility: 'companies',
  templateUsed: '',
  updatedAt: '2026-12-01T00:00:00Z',
};

/** Required A, required B, preferred C. Total weight = 2 + 2 + 1 = 5. */
const baseInternship: InternshipModel = {
  id: 'int-1',
  companyId: 'comp-1',
  title: 'Frontend Intern',
  industry: 'web_software',
  description: 'Build React UI',
  responsibilities: '',
  evaluationCriteria: '',
  experienceRequirement: 'project',
  workMode: 'hybrid',
  location: 'hanoi',
  duration: '3months',
  weeklyHoursMin: 16,
  weeklyHoursMax: 32,
  scheduleNotes: '',
  benefits: '',
  allowanceInfo: '',
  salaryType: 'undisclosed',
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: 'VND',
  applicationDeadline: '2026-12-30',
  presentationDate: '',
  presentationLocation: '',
  status: 'published',
  skills: [
    {skillId: A, importance: 'required', minLevel: 2},
    {skillId: B, importance: 'required', minLevel: 2},
    {skillId: C, importance: 'preferred', minLevel: 1},
  ],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

/** A project that qualifies as evidence (contribution AND result) unless overridden. */
function makeProject(id: string, skillIds: string[], overrides: Partial<ProjectModel> = {}): ProjectModel {
  return {
    id,
    studentId: 'stu-1',
    title: `Project ${id}`,
    summary: '',
    description: '',
    role: 'Dev',
    teamSize: 1,
    periodLabel: '',
    personalContribution: 'Implemented the UI and API client',
    impactOrOutcome: 'Used by 30 classmates; page load reduced by 40%',
    technologies: '',
    githubUrl: '',
    demoUrl: '',
    videoUrl: '',
    coverImageUrl: '',
    galleryUrls: [],
    attachments: [],
    isFeatured: false,
    skillIds,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function makeAchievement(id: string, skillIds: string[]): AchievementModel {
  return {
    id,
    studentId: 'stu-1',
    title: 'Hackathon',
    category: 'hackathon',
    issuer: 'Univ',
    achievedAt: '2026-10',
    description: '',
    evidenceUrl: '',
    skillIds,
    createdAt: '',
    updatedAt: '',
  };
}

function skill(skillId: string, selfLevel: StudentSkillItem['selfLevel'] = 3): StudentSkillItem {
  return {studentId: 'stu-1', skillId, selfLevel, practiceMonths: 6, note: ''};
}

function match(overrides: Partial<Parameters<typeof computeMatch>[0]> = {}): MatchResult {
  return computeMatch({
    student: baseStudent,
    studentSkills: [],
    projects: [],
    achievements: [],
    internship: baseInternship,
    referenceDate: REF,
    ...overrides,
  });
}

describe('Task 09 score formula', () => {
  it('uses evidenced = 1, declared = 0.5, missing = 0 and required = 2, preferred = 1', () => {
    expect(SKILL_POINTS).toEqual({evidenced: 1, declared: 0.5, missing: 0});
    expect(SKILL_WEIGHTS).toEqual({required: 2, preferred: 1});
  });

  it('worked example: required A evidenced + required B declared + preferred C missing = 60', () => {
    // (1×2 + 0.5×2 + 0×1) / (2 + 2 + 1) × 100 = 3 / 5 × 100 = 60
    const result = match({studentSkills: [skill(A), skill(B)], projects: [makeProject('p1', [A])]});
    expect(result.score).toBe(60);
    expect(result.skillScore).toBe(60);
    expect(result.earnedWeight).toBe(3);
    expect(result.totalWeight).toBe(5);
    expect(result.algorithmVersion).toBe('phase2-v2');
    expect(result.insufficientReason).toBeNull();
    expect(result.skillBreakdown).toEqual([
      {skillId: A, importance: 'required', weight: 2, status: 'evidenced', points: 1},
      {skillId: B, importance: 'required', weight: 2, status: 'declared', points: 0.5},
      {skillId: C, importance: 'preferred', weight: 1, status: 'missing', points: 0},
    ]);
    expect(result.missingRequiredSkillIds).toEqual([]);
    expect(result.missingPreferredSkillIds).toEqual([C]);
    expect(result.unverifiedMatchedSkills).toEqual([B]);
    expect(result.eligibility).toBe('eligible');
    expect(result.nextActions.find(a => a.code === 'add_project_evidence')?.skillIds).toEqual([B]);
    expect(result.nextActions.map(a => a.code)).toContain('ready_to_apply');
  });

  it('worked examples: all evidenced = 100, all declared = 50, nothing matching = 0 (not null)', () => {
    expect(match({projects: [makeProject('p1', [A, B, C])]}).score).toBe(100);
    expect(match({studentSkills: [skill(A), skill(B), skill(C)]}).score).toBe(50);
    const none = match({studentSkills: [skill(SKILL_IDS.PYTHON)]});
    expect(none.score).toBe(0);
    expect(none.insufficientReason).toBeNull();
    expect(none.missingRequiredSkillIds).toEqual([A, B]);
    expect(none.nextActions[0]).toMatchObject({code: 'build_missing_skills', priority: 'high', skillIds: [A, B]});
  });

  it('worked example: required A missing + required B evidenced + preferred C declared = 50', () => {
    // (0×2 + 1×2 + 0.5×1) / 5 × 100 = 2.5 / 5 × 100 = 50
    const result = match({studentSkills: [skill(C)], projects: [makeProject('p1', [B])]});
    expect(result.earnedWeight).toBe(2.5);
    expect(result.score).toBe(50);
    expect(result.eligibility).toBe('partial');
    expect(result.nextActions.map(a => a.code)).toContain('apply_with_learning_plan');
  });

  it('rounds to the nearest integer: required declared + preferred evidenced = 67', () => {
    // (0.5×2 + 1×1) / 3 × 100 = 66.67 → 67
    const internship: InternshipModel = {
      ...baseInternship,
      skills: [
        {skillId: A, importance: 'required', minLevel: 1},
        {skillId: C, importance: 'preferred', minLevel: 1},
      ],
    };
    expect(match({internship, studentSkills: [skill(A)], projects: [makeProject('p1', [C])]}).score).toBe(67);
  });

  it('counts each listing skill once (duplicate keeps required and the higher minimum level)', () => {
    const internship: InternshipModel = {
      ...baseInternship,
      skills: [
        {skillId: A, importance: 'preferred', minLevel: 1},
        {skillId: A, importance: 'required', minLevel: 3},
      ],
    };
    const result = match({internship, studentSkills: [skill(A, 2)]});
    expect(result.totalWeight).toBe(2);
    expect(result.skillBreakdown).toEqual([
      {skillId: A, importance: 'required', weight: 2, status: 'declared', points: 0.5},
    ]);
    expect(result.score).toBe(50);
    expect(result.belowMinLevelSkills).toEqual([{skillId: A, importance: 'required', selfLevel: 2, minLevel: 3}]);
  });

  it('counts a student skill once even when it is declared and linked to several projects/achievements', () => {
    const result = match({
      studentSkills: [skill(A), skill(B), skill(C)],
      projects: [makeProject('p1', [A]), makeProject('p2', [A, B])],
      achievements: [makeAchievement('a1', [A])],
    });
    // A, B evidenced (2 + 2), C declared (0.5) → 4.5 / 5
    expect(result.score).toBe(90);
    expect(result.matchedSkills.find(m => m.skillId === A)?.projectIds).toEqual(['p1', 'p2']);
  });
});

describe('Task 06 ④ evidence definition', () => {
  it('a project is evidence only with BOTH personal contribution and result', () => {
    expect(isProjectEvidence({personalContribution: 'Built API', impactOrOutcome: 'Shipped'})).toBe(true);
    expect(isProjectEvidence({personalContribution: 'Built API', impactOrOutcome: ''})).toBe(false);
    expect(isProjectEvidence({personalContribution: '', impactOrOutcome: 'Shipped'})).toBe(false);
    expect(isProjectEvidence({personalContribution: '   ', impactOrOutcome: '  '})).toBe(false);
  });

  it('a linked project without contribution or result counts as declared and asks to complete it', () => {
    const contributionOnly = makeProject('p1', [A, B, C], {impactOrOutcome: ''});
    const resultOnly = makeProject('p2', [A, B, C], {personalContribution: ''});
    for (const project of [contributionOnly, resultOnly]) {
      const result = match({projects: [project]});
      expect(result.score).toBe(50);
      expect(result.matchedSkills.every(m => !m.evidenced)).toBe(true);
      expect(result.matchedSkills[0]).toMatchObject({projectIds: [], incompleteProjectIds: [project.id]});
      expect(result.evidenceRatio).toBe(0);
      expect(result.nextActions.find(a => a.code === 'complete_project_details')).toEqual({
        code: 'complete_project_details',
        priority: 'medium',
        skillIds: [A, B, C],
        projectIds: [project.id],
      });
      expect(result.nextActions.map(a => a.code)).not.toContain('add_project_evidence');
    }
    const complete = match({projects: [makeProject('p3', [A, B, C])]});
    expect(complete.score).toBe(100);
    expect(complete.evidenceRatio).toBe(100);
    expect(complete.matchedSkills[0]).toMatchObject({evidenced: true, projectIds: ['p3'], incompleteProjectIds: []});
  });

  it('achievement-linked skills count as declared (supporting material, not evidence)', () => {
    const result = match({achievements: [makeAchievement('a1', [A, B])]});
    // A, B declared: (0.5×2 + 0.5×2 + 0) / 5 = 40
    expect(result.score).toBe(40);
    expect(result.matchedSkills.map(m => [m.skillId, m.evidenced, m.achievementIds])).toEqual([
      [A, false, ['a1']],
      [B, false, ['a1']],
    ]);
    expect(result.nextActions.find(a => a.code === 'add_project_evidence')?.skillIds).toEqual([A, B]);
  });

  it('summarizeStudentSkillEvidence separates evidenced, declared-only and incomplete projects', () => {
    const summary = summarizeStudentSkillEvidence(
      [skill(C)],
      [makeProject('p1', [A]), makeProject('p2', [B], {impactOrOutcome: ''})],
      [makeAchievement('a1', [B])],
    );
    expect(summary.evidencedSkillIds).toEqual([A]);
    expect(summary.declaredSkillIds.sort()).toEqual([A, B, C].sort());
    expect(summary.declaredOnlySkillIds.sort()).toEqual([B, C].sort());
    expect(summary.projectIdsBySkill).toEqual({[A]: ['p1']});
    expect(summary.incompleteProjectIdsBySkill).toEqual({[B]: ['p2']});
    expect(summary.incompleteProjectIds).toEqual(['p2']);
    expect(summary.achievementIdsBySkill).toEqual({[B]: ['a1']});
  });
});

describe('insufficient data (Task 09 ⑦ / Task 10 ⑦)', () => {
  it('no score when the listing has no skill requirements', () => {
    const noSkills: InternshipModel = {...baseInternship, id: 'int-none', experienceRequirement: 'none', skills: []};
    const project = makeProject('p1', [A, B, C]);
    const none = match({internship: noSkills, projects: [project]});
    expect(none.score).toBeNull();
    expect(none.skillScore).toBe(0);
    expect(none.totalWeight).toBe(0);
    expect(none.skillBreakdown).toEqual([]);
    expect(none.hasSkillRequirements).toBe(false);
    expect(none.insufficientReason).toBe('no_listing_skills');
    expect(none.eligibility).toBe('insufficient_data');
    expect(none.reasons.map(r => r.code)).toContain('no_skill_requirements');
    const codes = none.nextActions.map(a => a.code);
    expect(codes).not.toContain('ready_to_apply');
    expect(codes).not.toContain('apply_with_learning_plan');
    expect(codes).not.toContain('add_project_evidence');

    // A scored listing (even 0%) always ranks above a no-score listing.
    const zero = match({studentSkills: [skill(SKILL_IDS.PYTHON)]});
    expect(zero.score).toBe(0);
    expect(compareMatchesDescending(zero, none)).toBeLessThan(0);
  });

  it('no score and only "complete your profile" when the student has no skill data', () => {
    const result = match({});
    expect(result.score).toBeNull();
    expect(result.insufficientReason).toBe('no_profile_skills');
    expect(result.eligibility).toBe('insufficient_data');
    expect(result.reasons).toEqual([{code: 'insufficient_profile_data'}]);
    expect(result.nextActions).toEqual([{code: 'complete_profile', priority: 'high'}]);
    expect(result.unmetConditions[0]).toBe('insufficient_profile_data');
    expect(result.skillBreakdown).toEqual([]);
  });

  it('projects or achievements without linked skills are not skill data', () => {
    const result = match({projects: [makeProject('p1', [])], achievements: [makeAchievement('a1', [])]});
    expect(result.score).toBeNull();
    expect(result.insufficientReason).toBe('no_profile_skills');
  });

  it('a closed listing stays ineligible even without profile data', () => {
    const result = match({internship: {...baseInternship, status: 'closed'}});
    expect(result.score).toBeNull();
    expect(result.eligibility).toBe('ineligible');
  });
});

describe('conditions are shown separately and never change the score (Task 09 ⑤)', () => {
  it('mismatched conditions keep the same score but block "ready to apply"', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const aligned = match({projects});
    const mismatched = match({
      projects,
      student: {
        ...baseStudent,
        preferredWorkModes: ['online'],
        preferredLocations: ['hcmc'],
        durationPreference: '6months+',
        weeklyHours: 10,
      },
    });
    expect(aligned.score).toBe(100);
    expect(mismatched.score).toBe(100);
    expect(aligned.conditionsSatisfied).toBe(true);
    expect(aligned.reasons.map(r => r.code)).toContain('conditions_aligned');
    expect(mismatched.conditionsSatisfied).toBe(false);
    expect(mismatched.unmetConditions).toEqual(
      expect.arrayContaining(['work_mode_mismatch', 'location_mismatch', 'duration_mismatch', 'weekly_hours_mismatch']),
    );
    // Weekly hours below the listing minimum is a listing-side requirement → partial, never ineligible.
    expect(mismatched.eligibility).toBe('partial');
    expect(mismatched.nextActions.map(a => a.code)).toContain('review_conditions');
    expect(mismatched.nextActions.map(a => a.code)).not.toContain('ready_to_apply');
  });

  it('a pure preference mismatch keeps eligibility but blocks ready_to_apply', () => {
    const result = match({
      projects: [makeProject('p1', [A, B, C])],
      student: {...baseStudent, preferredWorkModes: ['online']},
    });
    expect(result.unmetConditions).toEqual(['work_mode_mismatch']);
    expect(result.score).toBe(100);
    expect(result.eligibility).toBe('eligible');
    expect(result.nextActions.map(a => a.code)).toEqual(['review_conditions']);
  });

  it('experience requirement is a condition, not a score input', () => {
    const declaredOnly = match({studentSkills: [skill(A), skill(B), skill(C)]});
    expect(declaredOnly.unmetConditions).toContain('experience_gap');
    expect(declaredOnly.score).toBe(50);
    expect(declaredOnly.eligibility).toBe('partial');
  });

  it('weekly hours: below minimum is a mismatch, a small surplus above maximum is tolerated', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const run = (weeklyHours: number) => match({projects, student: {...baseStudent, weeklyHours}});
    expect(run(15).unmetConditions).toContain('weekly_hours_mismatch');
    expect(run(15).score).toBe(100);
    expect(run(16).unmetConditions).not.toContain('weekly_hours_mismatch');
    expect(run(40).unmetConditions).not.toContain('weekly_hours_mismatch');
    expect(run(41).unmetConditions).toContain('weekly_hours_mismatch');
  });

  it('flags availability after the presentation date', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const internship = {...baseInternship, presentationDate: '2027-02-01'};
    const late = match({projects, internship, student: {...baseStudent, availableFrom: '2027-03-01'}});
    const ok = match({projects, internship, student: {...baseStudent, availableFrom: '2027-01-10'}});
    expect(late.unmetConditions).toContain('availability_mismatch');
    expect(late.score).toBe(ok.score);
    expect(late.nextActions.map(a => a.code)).not.toContain('ready_to_apply');
    expect(ok.nextActions.map(a => a.code)).toContain('ready_to_apply');
  });

  it('desired industry / role are informational reasons with no score bonus', () => {
    const studentSkills = [skill(A), skill(B), skill(C)];
    const interested = match({studentSkills});
    const neutral = match({studentSkills, student: {...baseStudent, desiredIndustries: [], desiredRoles: []}});
    expect(interested.industryInterest).toBe(true);
    expect(interested.desiredRoleMatch).toBe(true);
    expect(interested.reasons.map(r => r.code)).toEqual(
      expect.arrayContaining(['industry_interest_match', 'desired_role_match']),
    );
    expect(interested.score).toBe(neutral.score);
    expect(neutral.reasons.map(r => r.code)).not.toContain('industry_interest_match');
  });
});

describe('minimum level and eligibility', () => {
  const leveled: InternshipModel = {
    ...baseInternship,
    experienceRequirement: 'none',
    skills: [{skillId: A, importance: 'required', minLevel: 4}],
  };

  it('a declared level below the minimum is reported but does not change the score', () => {
    const atLevel = match({internship: leveled, studentSkills: [skill(A, 4)]});
    const below = match({internship: leveled, studentSkills: [skill(A, 2)]});
    expect(atLevel.score).toBe(50);
    expect(below.score).toBe(50);
    expect(atLevel.belowMinLevelSkills).toEqual([]);
    expect(atLevel.eligibility).toBe('eligible');
    expect(below.belowMinLevelSkills).toEqual([{skillId: A, importance: 'required', selfLevel: 2, minLevel: 4}]);
    expect(below.eligibility).toBe('partial');
    expect(below.reasons.map(r => r.code)).toContain('below_min_level');
    expect(below.nextActions.find(a => a.code === 'raise_skill_level')).toMatchObject({priority: 'high', skillIds: [A]});
    expect(below.nextActions.map(a => a.code)).not.toContain('ready_to_apply');
    expect(below.matchedSkills[0]).toMatchObject({selfLevel: 2, minLevel: 4, belowMinLevel: true});
  });

  it('a preferred skill below the minimum does not block eligibility', () => {
    const internship: InternshipModel = {
      ...baseInternship,
      experienceRequirement: 'none',
      skills: [
        {skillId: A, importance: 'required', minLevel: 1},
        {skillId: C, importance: 'preferred', minLevel: 3},
      ],
    };
    const result = match({
      internship,
      studentSkills: [skill(A, 3), skill(C, 1)],
      projects: [makeProject('p1', [A, C])],
    });
    expect(result.score).toBe(100);
    expect(result.eligibility).toBe('eligible');
    expect(result.nextActions.find(a => a.code === 'raise_skill_level')?.priority).toBe('medium');
    expect(result.nextActions.map(a => a.code)).toContain('ready_to_apply');
  });

  it('missing required skills make an open listing partial, never ineligible', () => {
    const oneMissing = match({projects: [makeProject('p1', [A, C])]});
    expect(oneMissing.missingRequiredSkillIds).toEqual([B]);
    expect(oneMissing.score).toBe(60);
    expect(oneMissing.eligibility).toBe('partial');
    expect(oneMissing.nextActions.map(a => a.code)).not.toContain('ready_to_apply');
    expect(oneMissing.nextActions.map(a => a.code)).toContain('apply_with_learning_plan');

    const allMissing = match({projects: [makeProject('p1', [C])]});
    expect(allMissing.score).toBe(20);
    expect(allMissing.eligibility).toBe('partial');
    expect(allMissing.nextActions.map(a => a.code)).not.toContain('apply_with_learning_plan');
  });

  it('ineligible only when the listing is not open (not published or deadline passed)', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const closed = match({projects, internship: {...baseInternship, status: 'closed'}});
    expect(closed.unmetConditions).toContain('not_published');
    expect(closed.eligibility).toBe('ineligible');
    expect(closed.score).toBe(100);
    const codes = closed.nextActions.map(a => a.code);
    expect(codes).not.toContain('ready_to_apply');
    expect(codes).not.toContain('apply_with_learning_plan');
    expect(codes).not.toContain('review_conditions');
  });

  it('treats the deadline day itself as open and the day after as passed', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const onDeadline = match({projects, referenceDate: '2026-12-30'});
    const after = match({projects, referenceDate: '2026-12-31'});
    expect(onDeadline.unmetConditions).not.toContain('deadline_passed');
    expect(onDeadline.nextActions.map(a => a.code)).toContain('ready_to_apply');
    expect(after.unmetConditions).toContain('deadline_passed');
    expect(after.eligibility).toBe('ineligible');
    expect(after.nextActions.map(a => a.code)).not.toContain('ready_to_apply');
  });
});

describe('ordering helpers', () => {
  const projects = [makeProject('p1', [A, B, C])];

  it('orders equal scores deterministically by internship id', () => {
    const make = (id: string) => match({projects, internship: {...baseInternship, id}});
    const list = [make('int-c'), make('int-a'), make('int-b')].sort(compareMatchesDescending);
    expect(list.map(m => m.internshipId)).toEqual(['int-a', 'int-b', 'int-c']);
  });

  it('compareRecommendedMatches: conditions satisfied first, then score desc, no-score last (Task 15 ③)', () => {
    const fitButMismatch = match({
      projects,
      internship: {...baseInternship, id: 'int-a'},
      student: {...baseStudent, preferredWorkModes: ['online']},
    });
    const lowerButAligned = match({
      studentSkills: [skill(A), skill(B), skill(C)],
      projects: [makeProject('p9', [])],
      internship: {...baseInternship, id: 'int-b'},
    });
    const noScore = match({projects, internship: {...baseInternship, id: 'int-0', skills: []}});
    expect(fitButMismatch.score).toBe(100);
    expect(fitButMismatch.conditionsSatisfied).toBe(false);
    expect(lowerButAligned.score).toBe(50);
    expect(lowerButAligned.conditionsSatisfied).toBe(true);
    expect(noScore.score).toBeNull();
    expect(noScore.conditionsSatisfied).toBe(true);
    const ordered = [noScore, fitButMismatch, lowerButAligned].sort(compareRecommendedMatches);
    expect(ordered.map(m => m.internshipId)).toEqual(['int-b', 'int-0', 'int-a']);
  });

  it('rankCandidates: score desc, insufficient-data candidates returned separately (Task 11)', () => {
    const candidates = [
      {id: 's-none', result: match({student: {...baseStudent, userId: 's-none'}})},
      {id: 's-60', result: match({student: {...baseStudent, userId: 's-60'}, studentSkills: [skill(A), skill(B)], projects: [makeProject('p1', [A])]})},
      {id: 's-100', result: match({student: {...baseStudent, userId: 's-100'}, projects})},
      {id: 's-50', result: match({student: {...baseStudent, userId: 's-50'}, studentSkills: [skill(A), skill(B), skill(C)]})},
    ];
    const {ranked, insufficientData} = rankCandidates(candidates, c => c.result);
    expect(ranked.map(c => c.id)).toEqual(['s-100', 's-60', 's-50']);
    expect(insufficientData.map(c => c.id)).toEqual(['s-none']);
  });
});

describe('date helpers', () => {
  it('formats the LOCAL calendar date, not the UTC date', () => {
    // 23:30 local time on Dec 31 must stay Dec 31 regardless of timezone offset.
    expect(localDateString(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
    expect(localDateString(new Date(2027, 0, 1, 0, 15))).toBe('2027-01-01');
  });

  it('isDeadlinePassed / isListingOpen honour status and an injected reference date', () => {
    expect(isDeadlinePassed({applicationDeadline: ''}, '2030-01-01')).toBe(false);
    expect(isDeadlinePassed({applicationDeadline: '2026-12-30'}, '2026-12-30')).toBe(false);
    expect(isDeadlinePassed({applicationDeadline: '2026-12-30'}, '2026-12-31')).toBe(true);
    expect(isListingOpen({status: 'published', applicationDeadline: '2026-12-30'}, REF)).toBe(true);
    expect(isListingOpen({status: 'draft', applicationDeadline: '2026-12-30'}, REF)).toBe(false);
    expect(isListingOpen({status: 'published', applicationDeadline: '2026-12-01'}, REF)).toBe(false);
  });
});

describe('condition data and presentation dates (Task 09 ⑤, Task 10 ⑦)', () => {
  const noConditions: StudentProfileModel = {
    ...baseStudent,
    preferredLocations: [],
    preferredWorkModes: [],
    availableFrom: '',
    durationPreference: '' as StudentProfileModel['durationPreference'],
    weeklyHours: null,
  };

  it('says the conditions were not compared when a student without skill data entered none', () => {
    const internship = {...baseInternship, experienceRequirement: 'none' as const};
    const result = match({student: noConditions, internship});
    expect(result.score).toBeNull();
    expect(result.reasons).toEqual([{code: 'insufficient_profile_data'}, {code: 'conditions_not_set'}]);
  });

  it('does not claim the conditions match when the student entered none', () => {
    const projects = [makeProject('p1', [A, B, C])];
    const result = match({projects, student: noConditions});
    const codes = result.reasons.map(r => r.code);
    expect(hasConditionPreferences(noConditions)).toBe(false);
    expect(codes).toContain('conditions_not_set');
    expect(codes).not.toContain('conditions_aligned');
    // Reporting only: the score and the condition result are unchanged.
    expect(result.score).toBe(match({projects}).score);
    expect(result.conditionsSatisfied).toBe(true);
  });

  it('any single entered condition counts as condition data', () => {
    expect(hasConditionPreferences({...noConditions, weeklyHours: 20})).toBe(true);
    expect(hasConditionPreferences({...noConditions, availableFrom: '2027-01-10'})).toBe(true);
    expect(hasConditionPreferences({...noConditions, preferredWorkModes: ['online']})).toBe(true);
  });

  it('compares availability with the local calendar date of a stored presentation time', () => {
    expect(localDatePart('2027-02-01')).toBe('2027-02-01');
    expect(localDatePart('')).toBe('');
    // A local time on 1 Feb 2027 whose UTC date is another day (at UTC+07, 00:30 local is
    // 17:30 UTC on 31 Jan), so the old `slice(0, 10)` would compare the wrong day.
    const offsetMinutes = new Date(2027, 1, 1).getTimezoneOffset();
    const stored = (offsetMinutes < 0 ? new Date(2027, 1, 1, 0, 30) : new Date(2027, 1, 1, 23, 30)).toISOString();
    // The UTC and local dates can only differ when the test runs outside UTC.
    if (offsetMinutes !== 0) expect(stored.slice(0, 10)).not.toBe('2027-02-01');
    expect(localDatePart(stored)).toBe('2027-02-01');
    const projects = [makeProject('p1', [A, B, C])];
    const internship = {...baseInternship, presentationDate: stored};
    const sameDay = match({projects, internship, student: {...baseStudent, availableFrom: '2027-02-01'}});
    const dayAfter = match({projects, internship, student: {...baseStudent, availableFrom: '2027-02-02'}});
    expect(sameDay.unmetConditions).not.toContain('availability_mismatch');
    expect(dayAfter.unmetConditions).toContain('availability_mismatch');
  });
});

describe('desired role keys (interview 2, F1 ④)', () => {
  it('recognises a predefined role key through its ja / vi / en aliases, with no score change', () => {
    const studentSkills = [skill(A), skill(B), skill(C)];
    const jaTitle = {...baseInternship, title: 'UI/UX・フロントエンド改善インターン'};
    const viTitle = {...baseInternship, title: 'Thực tập sinh lập trình web'};
    const byKey = match({studentSkills, internship: jaTitle, student: {...baseStudent, desiredRoles: ['frontend']}});
    const none = match({studentSkills, internship: jaTitle, student: {...baseStudent, desiredRoles: []}});
    expect(byKey.desiredRoleMatch).toBe(true);
    expect(byKey.reasons.map(r => r.code)).toContain('desired_role_match');
    expect(byKey.score).toBe(none.score);
    expect(match({studentSkills, internship: viTitle, student: {...baseStudent, desiredRoles: ['frontend']}}).desiredRoleMatch).toBe(true);
  });

  it('does not match an unrelated key, and keeps matching custom free-text roles as written', () => {
    const studentSkills = [skill(A), skill(B), skill(C)];
    expect(match({studentSkills, student: {...baseStudent, desiredRoles: ['qa']}}).desiredRoleMatch).toBe(false);
    expect(match({studentSkills, student: {...baseStudent, desiredRoles: ['Frontend Intern']}}).desiredRoleMatch).toBe(true);
  });
});
