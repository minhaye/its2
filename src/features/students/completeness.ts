import type {StudentPortfolioBundle, StudentProfileModel} from '../types';

/**
 * Profile completeness (MVP spec Task 15 ⑦⑧). Five equally weighted groups; projects and
 * achievements are never required (Task 05 ⑥, Task 15 ⑧), so a student without any
 * experience can still reach 100%.
 *
 * - personal_info: full name and self-introduction (avatar is optional, listed in `optionalMissing`).
 * - education: university, major and academic year.
 * - career_direction: career goal and at least one desired role or industry.
 * - skills: at least one skill selected from the shared catalog with a self-assessed level.
 * - internship_conditions: preferred location, work mode, period (duration) and weekly hours.
 */
export type CompletenessGroupId =
  | 'personal_info'
  | 'education'
  | 'career_direction'
  | 'skills'
  | 'internship_conditions';

/** Profile fields (StudentProfileModel keys, plus 'skills') that a group is missing. */
export type CompletenessField = keyof StudentProfileModel | 'skills';

export interface CompletenessCheckItem {
  id: CompletenessGroupId;
  done: boolean;
  /** Page that fixes the group. */
  path: string;
  /** Required fields of this group that are still empty. */
  missingFields: CompletenessField[];
  /** Optional fields that would improve the group (never affect `done`). */
  optionalMissing: CompletenessField[];
}

export interface StudentCompletenessResult {
  /** done groups / 5 × 100, rounded. */
  percent: number;
  checklist: CompletenessCheckItem[];
  doneCount: number;
  totalCount: number;
  /** Groups still incomplete, in checklist order (for "next action" guidance). */
  nextGroups: CompletenessGroupId[];
}

function blank(value: string | null | undefined): boolean {
  return !value || !value.trim();
}

function group(
  id: CompletenessGroupId,
  missingFields: CompletenessField[],
  optionalMissing: CompletenessField[] = [],
): CompletenessCheckItem {
  return {id, done: missingFields.length === 0, path: '/profile', missingFields, optionalMissing};
}

export function computeStudentCompleteness(
  bundle: Pick<StudentPortfolioBundle, 'profile' | 'skills'>,
): StudentCompletenessResult {
  const {profile, skills} = bundle;
  const missing = (checks: Array<[CompletenessField, boolean]>): CompletenessField[] =>
    checks.filter(([, isMissing]) => isMissing).map(([field]) => field);

  const checklist: CompletenessCheckItem[] = [
    group(
      'personal_info',
      missing([
        ['fullName', blank(profile.fullName)],
        ['bio', blank(profile.bio)],
      ]),
      missing([['avatarUrl', blank(profile.avatarUrl)]]),
    ),
    group(
      'education',
      missing([
        ['university', blank(profile.university)],
        ['major', blank(profile.major)],
        ['academicYear', blank(profile.academicYear)],
      ]),
    ),
    group(
      'career_direction',
      missing([
        ['careerGoal', blank(profile.careerGoal)],
        ['desiredRoles', profile.desiredRoles.length === 0 && profile.desiredIndustries.length === 0],
      ]),
    ),
    group('skills', missing([['skills', skills.length === 0]])),
    group(
      'internship_conditions',
      missing([
        ['preferredLocations', profile.preferredLocations.length === 0],
        ['preferredWorkModes', profile.preferredWorkModes.length === 0],
        ['durationPreference', !profile.durationPreference],
        ['weeklyHours', profile.weeklyHours == null],
      ]),
      missing([
        ['availableFrom', blank(profile.availableFrom)],
        ['scheduleNotes', blank(profile.scheduleNotes)],
      ]),
    ),
  ];
  const doneCount = checklist.filter(item => item.done).length;
  return {
    percent: Math.round((doneCount / checklist.length) * 100),
    checklist,
    doneCount,
    totalCount: checklist.length,
    nextGroups: checklist.filter(item => !item.done).map(item => item.id),
  };
}
