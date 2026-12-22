import {describe, expect, it} from 'vitest';
import {SKILL_IDS} from '../skills/catalog';
import type {CompanyModel, InternshipModel, ProjectModel, StudentProfileModel} from '../types';
import {computeCompanyRecommendations, computeInternshipRecommendations} from './engine';

const REF = '2026-12-05';

const student: StudentProfileModel = {
  userId: 'stu-1',
  fullName: 'Mirai',
  avatarUrl: '',
  university: 'VNU',
  major: 'IT',
  academicYear: '3年',
  careerGoal: 'Web',
  bio: '',
  desiredRoles: [],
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

const companies: CompanyModel[] = [
  {id: 'c1', name: 'Alpha Tech', logoUrl: '', industry: 'web_software', sizeBand: '50-100', location: 'hanoi', address: '', websiteUrl: '', description: '', workEnvironment: '', cultureTags: [], products: '', businessContent: '', mentorSystem: '', selectionSteps: [], contactMethod: '', updatedAt: ''},
  {id: 'c2', name: 'Beta Data', logoUrl: '', industry: 'data_ai', sizeBand: '10-50', location: 'hanoi', address: '', websiteUrl: '', description: '', workEnvironment: '', cultureTags: [], products: '', businessContent: '', mentorSystem: '', selectionSteps: [], contactMethod: '', updatedAt: ''},
];

const internships: InternshipModel[] = [
  {
    id: 'i1', companyId: 'c1', title: 'React Intern', industry: 'web_software', description: 'React UI',
    responsibilities: '', evaluationCriteria: '', experienceRequirement: 'none', workMode: 'hybrid', location: 'hanoi',
    duration: '3months', weeklyHoursMin: 16, weeklyHoursMax: 32, scheduleNotes: '', benefits: '', allowanceInfo: '',
    salaryType: 'undisclosed',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'VND',
    applicationDeadline: '2026-12-30', presentationDate: '', presentationLocation: '', status: 'published',
    skills: [{skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 1}],
    createdAt: '', updatedAt: '',
  },
  {
    id: 'i2', companyId: 'c2', title: 'Python Draft', industry: 'data_ai', description: 'Draft role',
    responsibilities: '', evaluationCriteria: '', experienceRequirement: 'none', workMode: 'online', location: 'remote',
    duration: '3months', weeklyHoursMin: 16, weeklyHoursMax: 32, scheduleNotes: '', benefits: '', allowanceInfo: '',
    salaryType: 'undisclosed',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'VND',
    applicationDeadline: '2026-12-30', presentationDate: '', presentationLocation: '', status: 'draft',
    skills: [{skillId: SKILL_IDS.PYTHON, importance: 'required', minLevel: 1}],
    createdAt: '', updatedAt: '',
  },
  {
    id: 'i3', companyId: 'c2', title: 'Python Data Intern', industry: 'data_ai', description: 'SQL + Python',
    responsibilities: '', evaluationCriteria: '', experienceRequirement: 'none', workMode: 'online', location: 'remote',
    duration: '3months', weeklyHoursMin: 16, weeklyHoursMax: 32, scheduleNotes: '', benefits: '', allowanceInfo: '',
    salaryType: 'undisclosed',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'VND',
    applicationDeadline: '2026-12-30', presentationDate: '', presentationLocation: '', status: 'published',
    skills: [{skillId: SKILL_IDS.PYTHON, importance: 'required', minLevel: 1}, {skillId: SKILL_IDS.SQL, importance: 'required', minLevel: 1}],
    createdAt: '', updatedAt: '',
  },
];

/** A project that qualifies as evidence (contribution AND result filled in). */
const reactProject: ProjectModel = {
  id: 'p1', studentId: 'stu-1', title: 'React Site', summary: '', description: 'React app', role: 'Frontend',
  teamSize: 1, periodLabel: '', personalContribution: 'Built the UI', impactOrOutcome: 'Shipped to 50 users', technologies: '',
  githubUrl: '', demoUrl: '', videoUrl: '', coverImageUrl: '', galleryUrls: [], attachments: [], isFeatured: true,
  skillIds: [SKILL_IDS.REACT], createdAt: '', updatedAt: '',
};

describe('computeCompanyRecommendations', () => {
  it('aggregates open published listings per company, excludes drafts, companyScore = best listing score', () => {
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [], internships, companies, referenceDate: REF,
    });

    expect(recs).toHaveLength(2);
    expect(recs[0].company.id).toBe('c1');
    expect(recs[0].companyScore).toBe(100);
    expect(recs[0].companyScore).toBe(recs[0].bestMatch.score);
    expect(recs[1].company.id).toBe('c2');
    expect(recs[1].companyScore).toBe(0);
    // Draft i2 excluded; only published i3 included.
    expect(recs[1].recommendedInternships.map(e => e.internship.id)).toEqual(['i3']);
    expect(recs[1].skillsToStrengthen).toEqual([SKILL_IDS.PYTHON, SKILL_IDS.SQL]);
    expect(recs.every(r => !r.sparseProfileFallback)).toBe(true);
  });

  it('returns a sparse-profile fallback with no score when the student has no skill data', () => {
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [], achievements: [], internships, companies, referenceDate: REF,
    });
    expect(recs).toHaveLength(2);
    expect(recs.every(r => r.sparseProfileFallback)).toBe(true);
    expect(recs.every(r => r.companyScore === null)).toBe(true);
    // No basis for skill advice without data (Task 10 ⑦).
    expect(recs.every(r => r.skillsToStrengthen.length === 0)).toBe(true);
    // Deterministic order without scores: desired industry first.
    expect(recs.map(r => r.company.id)).toEqual(['c1', 'c2']);
  });

  it('excludes expired listings and drops companies whose listings are all expired', () => {
    const expired: InternshipModel = {...internships[0], id: 'i-exp', applicationDeadline: '2026-12-01'};
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [],
      internships: [expired, internships[2]], companies, referenceDate: REF,
    });
    expect(recs.map(r => r.company.id)).toEqual(['c2']);
    expect(recs.flatMap(r => r.recommendedInternships.map(e => e.internship.id))).not.toContain('i-exp');
    expect(recs[0].skillsToStrengthen).not.toContain(SKILL_IDS.REACT);
  });

  it('keeps a listing on its deadline day (local date comparison)', () => {
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [],
      internships: [internships[0]], companies, referenceDate: '2026-12-30',
    });
    expect(recs.map(r => r.company.id)).toEqual(['c1']);
  });

  it('returns [] when nothing is open', () => {
    expect(
      computeCompanyRecommendations({
        student, studentSkills: [], projects: [reactProject], achievements: [],
        internships, companies, referenceDate: '2027-02-01',
      }),
    ).toEqual([]);
  });

  it('a listing without skill requirements has no score and ranks after scored listings', () => {
    const noSkill: InternshipModel = {...internships[2], id: 'i-none', skills: []};
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [],
      internships: [internships[0], noSkill], companies, referenceDate: REF,
    });
    expect(recs.map(r => r.company.id)).toEqual(['c1', 'c2']);
    expect(recs[1].companyScore).toBeNull();
    expect(recs[1].bestMatch.insufficientReason).toBe('no_listing_skills');
    expect(recs[1].sparseProfileFallback).toBe(false);
    expect(recs[1].skillsToStrengthen).toEqual([]);
  });

  it('breaks ties deterministically: industry interest, then name, then id', () => {
    const tieCompanies: CompanyModel[] = [
      {...companies[0], id: 'z', name: 'Same', industry: 'data_ai'},
      {...companies[0], id: 'y', name: 'Same', industry: 'data_ai'},
      {...companies[0], id: 'x', name: 'Other', industry: 'web_software'},
    ];
    const listing = (id: string, companyId: string): InternshipModel => ({...internships[0], id, companyId, industry: 'other'});
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [],
      internships: [listing('l1', 'z'), listing('l2', 'y'), listing('l3', 'x')],
      companies: tieCompanies, referenceDate: REF,
    });
    expect(recs.map(r => r.company.id)).toEqual(['x', 'y', 'z']);
    expect(recs[0].industryInterest).toBe(true);
  });

  it('sparse profile fallback ranks desired-industry companies first', () => {
    const recs = computeCompanyRecommendations({
      student: {...student, desiredIndustries: ['data_ai']}, studentSkills: [], projects: [], achievements: [],
      internships, companies, referenceDate: REF,
    });
    expect(recs.every(r => r.sparseProfileFallback)).toBe(true);
    expect(recs.map(r => r.company.id)).toEqual(['c2', 'c1']);
  });

  it('adds below-minimum-level skills to skillsToStrengthen without changing the score', () => {
    const leveled: InternshipModel = {
      ...internships[0], skills: [{skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 4}],
    };
    const recs = computeCompanyRecommendations({
      student,
      studentSkills: [{studentId: 'stu-1', skillId: SKILL_IDS.REACT, selfLevel: 2, practiceMonths: 3, note: ''}],
      projects: [reactProject], achievements: [], internships: [leveled], companies, referenceDate: REF,
    });
    expect(recs[0].companyScore).toBe(100);
    expect(recs[0].skillsToStrengthen).toEqual([SKILL_IDS.REACT]);
  });
});

describe('computeInternshipRecommendations (Task 15 ②③)', () => {
  const reactListing = (id: string, overrides: Partial<InternshipModel> = {}): InternshipModel => ({
    ...internships[0], id, ...overrides,
  });

  it('puts condition-satisfied listings first, then score desc, insufficient data last', () => {
    const recs = computeInternshipRecommendations({
      student,
      studentSkills: [],
      projects: [reactProject],
      achievements: [],
      companies,
      referenceDate: REF,
      internships: [
        // 100%, but the work mode does not fit the student's preference.
        reactListing('a-offline-100', {workMode: 'offline'}),
        // 50%: React required evidenced (1×2) + TypeScript required missing (0×2) = 2 / 4
        reactListing('b-aligned-50', {
          skills: [
            {skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 1},
            {skillId: SKILL_IDS.TYPESCRIPT, importance: 'required', minLevel: 1},
          ],
        }),
        // 100% and aligned.
        reactListing('c-aligned-100'),
        // No skill requirements → no score.
        reactListing('d-no-skills', {skills: []}),
        // Not open: excluded entirely.
        reactListing('e-closed', {status: 'closed'}),
        reactListing('f-expired', {applicationDeadline: '2026-12-04'}),
      ],
    });
    expect(recs.map(r => [r.internship.id, r.match.score, r.match.conditionsSatisfied])).toEqual([
      // Task 15 ③: condition-satisfying listings first (no score last within that group),
      // then the listing with an unmet condition.
      ['c-aligned-100', 100, true],
      ['b-aligned-50', 50, true],
      ['d-no-skills', null, true],
      ['a-offline-100', 100, false],
    ]);
    expect(recs.every(r => r.company.id === 'c1')).toBe(true);
  });

  it('company card keeps the score and advice of a scored listing when its top listing has no score', () => {
    const recs = computeCompanyRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [], companies, referenceDate: REF,
      internships: [
        // Ranked first (conditions satisfied) but has no skill requirements, so no score.
        reactListing('d-no-skills', {skills: []}),
        // 50% with TypeScript missing; the work mode does not fit, so it ranks second.
        reactListing('b-offline-50', {
          workMode: 'offline',
          skills: [
            {skillId: SKILL_IDS.REACT, importance: 'required', minLevel: 1},
            {skillId: SKILL_IDS.TYPESCRIPT, importance: 'required', minLevel: 1},
          ],
        }),
      ],
    });
    expect(recs).toHaveLength(1);
    expect(recs[0].recommendedInternships.map(r => r.internship.id)).toEqual(['d-no-skills', 'b-offline-50']);
    expect(recs[0].bestMatch.score).toBeNull();
    expect(recs[0].companyScore).toBe(50);
    expect(recs[0].skillsToStrengthen).toContain(SKILL_IDS.TYPESCRIPT);
    expect(recs[0].matchedSkillIds).toContain(SKILL_IDS.REACT);
  });

  it('is deterministic for equal keys (internship id)', () => {
    const recs = computeInternshipRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [], companies, referenceDate: REF,
      internships: [reactListing('z'), reactListing('m'), reactListing('a')],
    });
    expect(recs.map(r => r.internship.id)).toEqual(['a', 'm', 'z']);
  });

  it('skips listings whose company is unknown', () => {
    const recs = computeInternshipRecommendations({
      student, studentSkills: [], projects: [reactProject], achievements: [], companies, referenceDate: REF,
      internships: [reactListing('orphan', {companyId: 'missing'})],
    });
    expect(recs).toEqual([]);
  });
});
