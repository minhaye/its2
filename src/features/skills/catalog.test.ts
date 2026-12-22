import {readdirSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';
import {CANONICAL_SKILLS, SKILL_CATEGORY_ORDER, groupBySkillCategory} from './catalog';

// The browser catalog must equal the skills the migrations insert (ids are foreign keys of
// student_skills / internship_skills / project_skills), so a renamed or missing skill fails here.

const MIGRATIONS = resolve(__dirname, '../../../supabase/migrations');
const TUPLE =
  /\('([0-9a-f-]{36})',\s*'([^']+)',\s*'([^']+)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*array\[([^\]]*)\]\)/g;

function skillsFromMigrations() {
  const rows = new Map<string, {id: string; slug: string; category: string; labelJa: string; labelVi: string; aliases: string[]}>();
  for (const file of readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(resolve(MIGRATIONS, file), 'utf8');
    for (const block of sql.split(/insert into public\.skills/i).slice(1)) {
      const values = block.split(/;\s*$/m)[0];
      for (const m of values.matchAll(TUPLE)) {
        const unquote = (s: string) => s.replace(/''/g, "'");
        const aliases = [...m[6].matchAll(/'((?:[^']|'')*)'/g)].map(a => unquote(a[1]));
        // Later migrations upsert (on conflict do update), so the last definition wins.
        rows.set(m[1], {id: m[1], slug: m[2], category: m[3], labelJa: unquote(m[4]), labelVi: unquote(m[5]), aliases});
      }
    }
  }
  return [...rows.values()];
}

function categoriesFromMigrations(): string[] {
  let latest: string[] = [];
  for (const file of readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(resolve(MIGRATIONS, file), 'utf8');
    for (const m of sql.matchAll(/category\s+in\s*\(([^)]*)\)/gi)) latest = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  }
  return latest;
}

describe('skill catalog (MVP修正方針 F1 ②)', () => {
  it('matches the skills inserted by the migrations exactly', () => {
    const fromSql = skillsFromMigrations().sort((a, b) => a.id.localeCompare(b.id));
    const fromApp = CANONICAL_SKILLS.map(s => ({
      id: s.id,
      slug: s.slug,
      category: s.category,
      labelJa: s.labelJa,
      labelVi: s.labelVi,
      aliases: s.aliases,
    })).sort((a, b) => a.id.localeCompare(b.id));
    expect(fromSql.length).toBeGreaterThanOrEqual(53);
    expect(fromApp).toEqual(fromSql);
  });

  it('uses only the categories the database allows, and shows every one of them', () => {
    expect([...categoriesFromMigrations()].sort()).toEqual([...SKILL_CATEGORY_ORDER].sort());
    for (const skill of CANONICAL_SKILLS) expect(SKILL_CATEGORY_ORDER).toContain(skill.category);
  });

  it('separates hard skills from soft skills, with soft skills registered', () => {
    const groups = groupBySkillCategory(CANONICAL_SKILLS, s => s.category);
    const soft = groups.find(g => g.group === 'soft');
    const hard = groups.find(g => g.group === 'hard');
    expect(soft?.categories.map(c => c.category)).toEqual(['soft']);
    expect(soft?.categories[0].items.map(s => s.slug)).toEqual(
      expect.arrayContaining(['communication', 'teamwork', 'horenso', 'problem-solving', 'logical-thinking', 'business-manners']),
    );
    expect(hard?.categories.map(c => c.category)).not.toContain('soft');
    expect(hard?.categories.flatMap(c => c.items).length).toBeGreaterThan(soft!.categories[0].items.length);
  });

  it('has unique ids and slugs and labels in both languages', () => {
    expect(new Set(CANONICAL_SKILLS.map(s => s.id)).size).toBe(CANONICAL_SKILLS.length);
    expect(new Set(CANONICAL_SKILLS.map(s => s.slug)).size).toBe(CANONICAL_SKILLS.length);
    for (const s of CANONICAL_SKILLS) {
      expect(s.labelJa.trim(), s.slug).not.toBe('');
      expect(s.labelVi.trim(), s.slug).not.toBe('');
    }
  });
});
