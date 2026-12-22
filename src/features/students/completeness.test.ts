import {describe, expect, it} from 'vitest';
import {SKILL_IDS} from '../skills/catalog';
import type {StudentProfileModel, StudentSkillItem} from '../types';
import {computeStudentCompleteness} from './completeness';
import {computeStudentCompleteness as fromTemplates} from './templates';

const complete: StudentProfileModel = {
  userId: 'stu-1',
  fullName: 'Demo Student',
  avatarUrl: '',
  university: 'Demo University',
  major: 'Information Technology',
  academicYear: '3年',
  careerGoal: 'Frontend engineer',
  bio: 'I like building small web tools.',
  desiredRoles: [],
  desiredIndustries: ['web_software'],
  preferredLocations: ['hanoi'],
  preferredWorkModes: ['hybrid'],
  availableFrom: '',
  durationPreference: '3months',
  weeklyHours: 20,
  scheduleNotes: '',
  desiredSalaryMin: null,
  desiredSalaryUnit: 'monthly',
  desiredSalaryCurrency: 'VND',
  portfolioVisibility: 'companies',
  templateUsed: '',
  updatedAt: '2026-12-01T00:00:00Z',
};

const oneSkill: StudentSkillItem[] = [
  {studentId: 'stu-1', skillId: SKILL_IDS.REACT, selfLevel: 2, practiceMonths: 3, note: ''},
];

describe('computeStudentCompleteness (Task 15 ⑦)', () => {
  it('reaches 100% with the five groups filled and no projects or avatar', () => {
    const result = computeStudentCompleteness({profile: complete, skills: oneSkill});
    expect(result.percent).toBe(100);
    expect(result.doneCount).toBe(5);
    expect(result.totalCount).toBe(5);
    expect(result.nextGroups).toEqual([]);
    expect(result.checklist.map(item => item.id)).toEqual([
      'personal_info',
      'education',
      'career_direction',
      'skills',
      'internship_conditions',
    ]);
    expect(result.checklist.every(item => item.path === '/profile')).toBe(true);
    // Optional fields are listed as hints but never block completion.
    expect(result.checklist[0].optionalMissing).toEqual(['avatarUrl']);
    expect(result.checklist[4].optionalMissing).toEqual(['availableFrom', 'scheduleNotes']);
  });

  it('is 0% for an empty profile and lists every missing required field', () => {
    const empty: StudentProfileModel = {
      ...complete,
      fullName: ' ',
      bio: '',
      university: '',
      major: '',
      academicYear: '',
      careerGoal: '',
      desiredRoles: [],
      desiredIndustries: [],
      preferredLocations: [],
      preferredWorkModes: [],
      durationPreference: '',
      weeklyHours: null,
    };
    const result = computeStudentCompleteness({profile: empty, skills: []});
    expect(result.percent).toBe(0);
    expect(result.nextGroups).toHaveLength(5);
    const byId = Object.fromEntries(result.checklist.map(item => [item.id, item.missingFields]));
    expect(byId).toEqual({
      personal_info: ['fullName', 'bio'],
      education: ['university', 'major', 'academicYear'],
      career_direction: ['careerGoal', 'desiredRoles'],
      skills: ['skills'],
      internship_conditions: ['preferredLocations', 'preferredWorkModes', 'durationPreference', 'weeklyHours'],
    });
  });

  it('counts each group equally (20% per group) and reports the next groups in order', () => {
    const result = computeStudentCompleteness({
      profile: {...complete, bio: '', weeklyHours: null},
      skills: oneSkill,
    });
    expect(result.percent).toBe(60);
    expect(result.nextGroups).toEqual(['personal_info', 'internship_conditions']);
  });

  it('career direction accepts either a desired role or a desired industry', () => {
    const rolesOnly = computeStudentCompleteness({
      profile: {...complete, desiredIndustries: [], desiredRoles: ['Frontend']},
      skills: oneSkill,
    });
    expect(rolesOnly.checklist.find(i => i.id === 'career_direction')?.done).toBe(true);
    const neither = computeStudentCompleteness({
      profile: {...complete, desiredIndustries: [], desiredRoles: []},
      skills: oneSkill,
    });
    expect(neither.checklist.find(i => i.id === 'career_direction')?.done).toBe(false);
  });

  it('is re-exported from templates for existing imports', () => {
    expect(fromTemplates).toBe(computeStudentCompleteness);
  });
});
