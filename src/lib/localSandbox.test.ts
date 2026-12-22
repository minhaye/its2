import {beforeEach, describe, expect, it} from 'vitest';
import {LocalSandboxBackend, SANDBOX_AUTH, SANDBOX_STORE, createSandboxSeed} from './localSandbox';
import {ServiceError, type InternshipModel} from '../features/types';
import {SKILL_IDS} from '../features/skills/catalog';

describe('LocalSandboxBackend security & domain boundaries', () => {
  let backend: LocalSandboxBackend;

  beforeEach(() => {
    localStorage.clear();
    backend = new LocalSandboxBackend();
  });

  it('prevents student A from reading student B private portfolio or modifying student B projects', async () => {
    const studentA = await backend.login({identifier: 'gakusei', password: '4444'});
    expect(studentA.role).toBe('student');

    // Make s2 private as s2
    const studentB = await backend.login({identifier: 'minhan', password: '4444'});
    const bundleB = await backend.getStudentBundle(studentB.id);
    expect(bundleB).not.toBeNull();
    await backend.saveStudentProfile(
      studentB.id,
      {...bundleB!.profile, portfolioVisibility: 'private'},
      bundleB!.skills,
    );

    // Switch back to studentA
    await backend.login({identifier: 'gakusei', password: '4444'});
    expect(await backend.getStudentBundle(studentB.id)).toBeNull();

    await expect(backend.deleteProject(studentB.id, 'p2')).rejects.toMatchObject({
      code: 'forbidden',
    });
  });

  it('blocks duplicate applications, student self-acceptance, and cross-company mutations', async () => {
    const student = await backend.login({identifier: 'gakusei', password: '4444'});

    // Create application to j1
    const app = await backend.createApplication(student.id, {
      internshipId: 'j1',
      selectedProjectIds: ['p1'],
      coverMessage: 'Please consider my portfolio',
    });
    expect(app.status).toBe('submitted');

    // Duplicate application rejected with conflict
    await expect(
      backend.createApplication(student.id, {
        internshipId: 'j1',
        selectedProjectIds: ['p1'],
        coverMessage: 'Duplicate try',
      }),
    ).rejects.toMatchObject({code: 'conflict'});

    // Student cannot call updateApplicationStatus as company
    await expect(
      backend.updateApplicationStatus('c1', app.id, {status: 'accepted'}),
    ).rejects.toMatchObject({code: 'forbidden'});

    // Company c2 (mirai) cannot mutate c1 (sakura) application or internship
    await backend.login({identifier: 'mirai', password: '4444'});
    await expect(
      backend.updateApplicationStatus('c1', app.id, {status: 'rejected'}),
    ).rejects.toMatchObject({code: 'forbidden'});
    await expect(backend.deleteInternship('c1', 'j1')).rejects.toMatchObject({
      code: 'forbidden',
    });

    // Owning company c1 (sakura) can advance pipeline and cannot reopen terminal state
    await backend.login({identifier: 'sakura', password: '4444'});
    const updated = await backend.updateApplicationStatus('c1', app.id, {
      status: 'accepted',
      nextStepNote: 'Welcome aboard',
    });
    expect(updated.status).toBe('accepted');

    await expect(
      backend.updateApplicationStatus('c1', app.id, {status: 'rejected'}),
    ).rejects.toMatchObject({code: 'validation'});
  });

  it('keeps company evaluations private and enforces connection-gated messaging', async () => {
    await backend.login({identifier: 'gakusei', password: '4444'});
    await expect(backend.listCompanyEvaluations('c1')).rejects.toMatchObject({
      code: 'forbidden',
    });

    // s4 (huy) has no application or scout with c2 (mirai), so cannot open conversation
    const huy = await backend.login({identifier: 'huy', password: '4444'});
    await expect(backend.ensureConversation(huy, huy.id, 'c2', 'j3')).rejects.toBeInstanceOf(ServiceError);
    await expect(backend.ensureConversation(huy, huy.id, 'c2', 'j3')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });
  });

  it('enforces terminal scout reply by recipient student only and never stores plaintext password on register', async () => {
    const comp = await backend.login({identifier: 'sakura', password: '4444'});
    const scout = await backend.sendScout(comp.companyId!, {
      studentId: 's4',
      internshipId: 'j1',
      selectionReason: 'UI Figma portfolio matches team needs',
      message: 'Would you like to interview?',
    });
    expect(scout.status).toBe('pending');

    // Company cannot reply to own scout
    await expect(backend.replyScout('s4', scout.id, 'accepted')).rejects.toMatchObject({
      code: 'forbidden',
    });

    // Student s4 replies accepted, then cannot flip again
    await backend.login({identifier: 'huy', password: '4444'});
    const accepted = await backend.replyScout('s4', scout.id, 'accepted');
    expect(accepted.status).toBe('accepted');

    await expect(backend.replyScout('s4', scout.id, 'declined')).rejects.toMatchObject({
      code: 'validation',
    });

    // Register new account and verify no plaintext password persisted
    const reg = await backend.register({
      role: 'company',
      displayName: 'Recruiter Test',
      companyName: 'Test Corp',
      email: 'recruiter@example.test',
      password: 'SuperSecretPassword99',
      language: 'vi',
    });
    expect(reg.user?.role).toBe('company');
    expect(localStorage.getItem(SANDBOX_STORE)).not.toContain('SuperSecretPassword99');
    expect(localStorage.getItem(SANDBOX_AUTH)).toBe(reg.user?.id);
  });
});

/** Parity tests: the demo backend must reject exactly what the Supabase triggers/RLS reject (D1-D10). */
describe('LocalSandboxBackend mirrors database rules', () => {
  let backend: LocalSandboxBackend;

  const login = (identifier: string) => backend.login({identifier, password: '4444'});

  function localDate(offsetDays: number): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  async function listingInput(overrides: Partial<InternshipModel> = {}) {
    const j1 = (await backend.getInternship('j1'))!;
    const {id: _id, companyId: _c, createdAt: _cr, updatedAt: _u, ...rest} = j1;
    return {...rest, title: 'Rule test listing', ...overrides};
  }

  async function setVisibility(identifier: string, visibility: 'private' | 'companies' | 'public') {
    const student = await login(identifier);
    const bundle = (await backend.getStudentBundle(student.id))!;
    await backend.saveStudentProfile(student.id, {...bundle.profile, portfolioVisibility: visibility}, bundle.skills);
  }

  beforeEach(() => {
    localStorage.clear();
    backend = new LocalSandboxBackend();
  });

  it('D1: rejects scouting a private student and opens no conversation', async () => {
    await setVisibility('huy', 'private');
    const company = await login('sakura');
    const convsBefore = (await backend.listConversations(company)).length;
    await expect(
      backend.sendScout('c1', {studentId: 's4', internshipId: 'j1', selectionReason: '', message: 'Hello'}),
    ).rejects.toMatchObject({code: 'forbidden', message: 'errors.scout_student_private'});
    expect((await backend.listConversations(company)).length).toBe(convsBefore);
  });

  it('D1: a scout no longer grants access to a private portfolio (company-side exclusion)', async () => {
    // s2 has a pending scout from c1 but no application to c1.
    await setVisibility('minhan', 'private');
    await setVisibility('huy', 'private');
    await login('sakura');
    const visible = (await backend.listVisibleStudents()).map(b => b.profile.userId);
    expect(visible).not.toContain('s2');
    expect(visible).not.toContain('s4');
    expect(visible).toContain('s1');
    expect(await backend.getStudentBundle('s2')).toBeNull();
    expect(await backend.getStudentBundle('s4')).toBeNull();
    // s1 applied to c1 (app1): visible even when private.
    await setVisibility('gakusei', 'private');
    await login('sakura');
    expect(await backend.getStudentBundle('s1')).not.toBeNull();
  });

  it('D1: rejects duplicate scouts, scouts after an active application, and unpublished/foreign listings', async () => {
    await login('sakura');
    // i1: pending scout c1 -> s2 for j1
    await expect(
      backend.sendScout('c1', {studentId: 's2', internshipId: 'j1', selectionReason: '', message: 'Again'}),
    ).rejects.toMatchObject({code: 'conflict', message: 'errors.scout_duplicate'});
    // app1: s1 -> j2 (reviewing)
    await expect(
      backend.sendScout('c1', {studentId: 's1', internshipId: 'j2', selectionReason: '', message: 'Hi'}),
    ).rejects.toMatchObject({code: 'conflict', message: 'errors.scout_already_applied'});
    // j3 belongs to c2
    await expect(
      backend.sendScout('c1', {studentId: 's4', internshipId: 'j3', selectionReason: '', message: 'Hi'}),
    ).rejects.toMatchObject({code: 'forbidden'});
    const draft = await backend.saveInternship('c1', await listingInput({status: 'draft'}));
    await expect(
      backend.sendScout('c1', {studentId: 's4', internshipId: draft.id, selectionReason: '', message: 'Hi'}),
    ).rejects.toMatchObject({code: 'forbidden', message: 'errors.not_published'});
  });

  it('D2: rejects applications after the deadline or to unpublished listings', async () => {
    await login('sakura');
    const expired = await backend.saveInternship('c1', await listingInput({applicationDeadline: localDate(-1)}));
    const today = await backend.saveInternship('c1', await listingInput({applicationDeadline: localDate(0)}));
    const draft = await backend.saveInternship('c1', await listingInput({status: 'draft'}));

    const student = await login('gakusei');
    const apply = (internshipId: string) =>
      backend.createApplication(student.id, {internshipId, selectedProjectIds: ['p1'], coverMessage: 'Hello'});
    await expect(apply(expired.id)).rejects.toMatchObject({code: 'validation', message: 'errors.deadline_passed'});
    await expect(apply(draft.id)).rejects.toMatchObject({code: 'validation', message: 'errors.not_published'});
    // The deadline day itself is still open.
    await expect(apply(today.id)).resolves.toMatchObject({status: 'submitted'});
  });

  it('D3/D4: listings with history cannot be deleted; closed listings stay readable for related students only', async () => {
    await login('sakura');
    await expect(backend.deleteInternship('c1', 'j2')).rejects.toMatchObject({
      code: 'conflict',
      message: 'errors.internship_has_history',
    });
    const fresh = await backend.saveInternship('c1', await listingInput());
    await backend.deleteInternship('c1', fresh.id);
    expect(await backend.getInternship(fresh.id)).toBeNull();

    const j2 = (await backend.getInternship('j2'))!;
    const {id: _id, companyId: _c, createdAt: _cr, updatedAt: _u, ...j2Input} = j2;
    await backend.saveInternship('c1', {...j2Input, status: 'closed'}, 'j2');

    await login('gakusei'); // s1 applied to j2
    expect((await backend.getInternship('j2'))?.status).toBe('closed');
    expect((await backend.listInternships()).map(j => j.id)).toContain('j2');

    await login('huy'); // no history with j2
    expect(await backend.getInternship('j2')).toBeNull();
    expect((await backend.listInternships()).map(j => j.id)).not.toContain('j2');
  });

  it('bookmarks: only published listings can be saved, but a closed saved listing can be unsaved', async () => {
    await login('sakura');
    const draft = await backend.saveInternship('c1', await listingInput({status: 'draft'}));
    const j1 = (await backend.getInternship('j1'))!;
    const {id: _id, companyId: _c, createdAt: _cr, updatedAt: _u, ...j1Input} = j1;
    await backend.saveInternship('c1', {...j1Input, status: 'closed'}, 'j1');

    const student = await login('gakusei'); // s1 saved j1 in the seed
    await expect(backend.toggleSavedInternship(student.id, draft.id)).rejects.toMatchObject({code: 'forbidden'});
    expect(await backend.toggleSavedInternship(student.id, 'j1')).not.toContain('j1');
  });

  it('D5: withdrawal notifies company members, not the student', async () => {
    const student = await login('gakusei');
    const before = (await backend.listNotifications(student.id)).length;
    await backend.withdrawApplication(student.id, 'app1');
    expect((await backend.listNotifications(student.id)).length).toBe(before);

    const company = await login('sakura');
    const latest = (await backend.listNotifications(company.id))[0];
    expect(latest).toMatchObject({
      titleKey: 'notif.application_withdrawn',
      kind: 'application_status',
      linkPath: '/company/applications?id=app1',
      params: {
        internshipTitle: 'ソフトウェアテスト実習',
        studentName: '高橋 未来',
        status: 'withdrawn',
        applicationId: 'app1',
        internshipId: 'j2',
      },
    });
  });

  it('D5: application updates notify the student only when something changed', async () => {
    const company = await login('sakura');
    await backend.updateApplicationStatus('c1', 'app1', {status: 'reviewing'});
    await backend.updateApplicationStatus('c1', 'app1', {
      status: 'reviewing',
      nextStepNote: '担当者にてポートフォリオを確認中です（3営業日以内にご連絡予定）。',
    });
    await login('gakusei');
    const unchanged = (await backend.listNotifications('s1')).filter(n => n.titleKey === 'notif.application_status_changed');
    expect(unchanged).toHaveLength(0);

    await login(company.email);
    await backend.updateApplicationStatus('c1', 'app1', {status: 'reviewing', companyFeedback: 'New feedback'});
    await login('gakusei');
    const changed = (await backend.listNotifications('s1')).filter(n => n.titleKey === 'notif.application_status_changed');
    expect(changed).toHaveLength(1);
    expect(changed[0].params).toMatchObject({
      status: 'reviewing',
      companyName: 'さくらテック株式会社（サンプル）',
      applicationId: 'app1',
      internshipId: 'j2',
    });
    expect(changed[0].linkPath).toBe('/applications?id=app1');
  });

  it('D5: scout replies notify company members', async () => {
    const student = await login('minhan');
    await backend.replyScout(student.id, 'i1', 'declined');
    const company = await login('sakura');
    const latest = (await backend.listNotifications(company.id))[0];
    expect(latest).toMatchObject({
      titleKey: 'notif.scout_replied',
      kind: 'scout',
      linkPath: '/company/scouts?id=i1',
      params: {
        studentName: 'グエン・ミン・アン',
        status: 'declined',
        internshipTitle: 'Web開発インターン',
        scoutId: 'i1',
        internshipId: 'j1',
      },
    });
  });

  it('D5/D6: message notifications, unread counts and mark-read only touch the other side', async () => {
    const student = await login('gakusei');
    await backend.sendMessage(student, 'conv1', 'Thank you!');

    const company = await login('sakura');
    const notif = (await backend.listNotifications(company.id))[0];
    expect(notif).toMatchObject({
      titleKey: 'notif.message_received',
      params: {senderName: '高橋 未来', conversationId: 'conv1', internshipTitle: 'ソフトウェアテスト実習'},
      linkPath: '/company/messages?thread=conv1',
      isRead: false,
    });
    expect((await backend.listConversations(company)).find(c => c.id === 'conv1')?.unreadCount).toBe(1);
    await backend.markConversationRead(company, 'conv1');
    expect((await backend.listConversations(company)).find(c => c.id === 'conv1')?.unreadCount).toBe(0);
    expect((await backend.listNotifications(company.id)).find(n => n.id === notif.id)?.isRead).toBe(true);
    // The company's own message msg1 is still unread by the student.
    const messages = await backend.listMessages('conv1');
    expect(messages.find(m => m.id === 'msg1')?.readAt).toBeNull();
    expect(messages.find(m => m.senderRole === 'student')?.readAt).not.toBeNull();

    await backend.sendMessage(company, 'conv1', 'See you');
    const student2 = await login('gakusei');
    const studentNotif = (await backend.listNotifications(student2.id))[0];
    expect(studentNotif.params.senderName).toBe('さくらテック株式会社（サンプル）');
    expect((await backend.listConversations(student2)).find(c => c.id === 'conv1')?.unreadCount).toBe(2);
    await backend.markConversationRead(student2, 'conv1');
    expect((await backend.listConversations(student2)).find(c => c.id === 'conv1')?.unreadCount).toBe(0);
    const threadNotifs = (await backend.listNotifications(student2.id)).filter(n => n.linkPath.endsWith('thread=conv1'));
    expect(threadNotifs.every(n => n.isRead)).toBe(true);

    // A non-party cannot mark the thread read.
    const other = await login('mirai');
    await expect(backend.markConversationRead(other, 'conv1')).rejects.toMatchObject({code: 'forbidden'});
  });

  it('D7: practical tasks and evaluations require an application or scout connection', async () => {
    await login('mirai'); // c2 has no connection with s1
    const task = {studentId: 's1', internshipId: 'j3', title: 'T', description: 'D', resourceUrl: ''};
    await expect(backend.createPracticalTask('c2', task)).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });
    const evaluation = {
      studentId: 's1',
      internshipId: 'j3',
      practicalSkill: 3,
      problemSolving: 3,
      learningDrive: 3,
      communication: 3,
      comment: '',
    };
    await expect(backend.saveCompanyEvaluation('c2', evaluation)).rejects.toMatchObject({code: 'forbidden'});
    // Listing of another company is rejected even with a connection.
    await login('sakura');
    await expect(backend.createPracticalTask('c1', {...task, internshipId: 'j3'})).rejects.toMatchObject({
      code: 'forbidden',
    });
    // Connected pair (c1 <-> s1 via app1) works; scores must be integers 1..5.
    await expect(backend.createPracticalTask('c1', {...task, internshipId: 'j2'})).resolves.toMatchObject({
      status: 'waiting',
    });
    await expect(
      backend.saveCompanyEvaluation('c1', {...evaluation, internshipId: 'j2', practicalSkill: 6}),
    ).rejects.toMatchObject({code: 'validation'});
    await expect(backend.saveCompanyEvaluation('c1', {...evaluation, internshipId: 'j2'})).resolves.toMatchObject({
      companyId: 'c1',
    });
  });

  it('D10: weekly hours must be integers 1..60 with min <= max', async () => {
    await login('sakura');
    for (const [min, max] of [
      [30, 10],
      [0, 10],
      [10, 61],
      [2.5, 10],
    ] as Array<[number, number]>) {
      await expect(
        backend.saveInternship('c1', await listingInput({weeklyHoursMin: min, weeklyHoursMax: max})),
      ).rejects.toMatchObject({code: 'validation', message: 'errors.weekly_hours_range'});
    }
    await expect(
      backend.saveInternship('c1', await listingInput({weeklyHoursMin: 10, weeklyHoursMax: 10})),
    ).resolves.toMatchObject({weeklyHoursMin: 10});
    await expect(
      backend.saveInternship('c1', await listingInput({weeklyHoursMin: null, weeklyHoursMax: 40})),
    ).resolves.toMatchObject({weeklyHoursMax: 40});

    const student = await login('gakusei');
    const bundle = (await backend.getStudentBundle(student.id))!;
    await expect(
      backend.saveStudentProfile(student.id, {...bundle.profile, weeklyHours: 61}, bundle.skills),
    ).rejects.toMatchObject({code: 'validation'});
    // Invalid skill values are rejected before anything is written.
    await expect(
      backend.saveStudentProfile(
        student.id,
        {...bundle.profile, fullName: 'Changed'},
        [{...bundle.skills[0], practiceMonths: 300}],
      ),
    ).rejects.toMatchObject({code: 'validation'});
    expect((await backend.getStudentBundle(student.id))?.profile.fullName).toBe('高橋 未来');
  });

  it('D9: project gallery accepts up to 6 http(s) URLs', async () => {
    const student = await login('gakusei');
    const p1 = (await backend.getStudentBundle(student.id))!.projects.find(p => p.id === 'p1')!;
    const {id: _id, studentId: _s, createdAt: _c, updatedAt: _u, ...input} = p1;
    const url = (n: number) => `https://img.example.com/${n}.png`;
    await expect(
      backend.saveProject(student.id, {...input, galleryUrls: [1, 2, 3, 4, 5, 6, 7].map(url)}, 'p1'),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.gallery_invalid'});
    await expect(
      backend.saveProject(student.id, {...input, galleryUrls: ['ftp://img.example.com/a.png']}, 'p1'),
    ).rejects.toMatchObject({code: 'validation'});
    const saved = await backend.saveProject(student.id, {...input, galleryUrls: [url(1), url(2)]}, 'p1');
    expect(saved.galleryUrls).toEqual([url(1), url(2)]);
    expect(
      (await backend.getStudentBundle(student.id))!.projects.find(p => p.id === 'p1')?.galleryUrls,
    ).toEqual([url(1), url(2)]);
  });

  it('achievements: create, edit, delete with skills; other users are rejected', async () => {
    const owner = await login('gakusei');
    const created = await backend.saveAchievement(owner.id, {
      title: '  New award  ',
      category: 'award',
      issuer: 'Uni',
      achievedAt: '2026-11',
      description: '',
      evidenceUrl: '',
      skillIds: [SKILL_IDS.HTML, SKILL_IDS.HTML, SKILL_IDS.CSS],
    });
    expect(created.title).toBe('New award');
    expect(created.skillIds).toEqual([SKILL_IDS.HTML, SKILL_IDS.CSS]);
    const {id, studentId: _s, createdAt: _c, updatedAt: _u, ...input} = created;
    const edited = await backend.saveAchievement(owner.id, {...input, title: 'Edited', skillIds: [SKILL_IDS.GIT]}, id);
    expect(edited).toMatchObject({title: 'Edited', skillIds: [SKILL_IDS.GIT]});
    await expect(backend.saveAchievement(owner.id, {...input, title: '   '}, id)).rejects.toMatchObject({
      code: 'validation',
    });

    const other = await login('minhan');
    await expect(backend.saveAchievement(owner.id, input, id)).rejects.toMatchObject({code: 'forbidden'});
    await expect(backend.deleteAchievement(owner.id, id)).rejects.toMatchObject({code: 'forbidden'});
    await expect(backend.saveAchievement(other.id, input, id)).rejects.toMatchObject({code: 'not_found'});

    await login('gakusei');
    await backend.deleteAchievement(owner.id, id);
    expect((await backend.getStudentBundle(owner.id))!.achievements.some(a => a.id === id)).toBe(false);
    await expect(backend.deleteAchievement(owner.id, id)).rejects.toMatchObject({code: 'not_found'});
  });
});

/** MVP_SPEC alignment (Task 05 ②, 07 ①⑥, 13 ⑥, 14 ①②): mirrors 20261212000100_phase2_hardening.sql. */
describe('LocalSandboxBackend MVP spec alignment', () => {
  let backend: LocalSandboxBackend;

  const login = (identifier: string) => backend.login({identifier, password: '4444'});

  function localDate(offsetDays: number): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  async function listingInput(overrides: Partial<InternshipModel> = {}) {
    const j1 = (await backend.getInternship('j1'))!;
    const {id: _id, companyId: _c, createdAt: _cr, updatedAt: _u, ...rest} = j1;
    return {...rest, title: 'Spec test listing', ...overrides};
  }

  beforeEach(() => {
    localStorage.clear();
    backend = new LocalSandboxBackend();
  });

  it('Task 07 ⑥: scouts require a listing whose deadline has not passed (deadline day is open)', async () => {
    await login('sakura');
    const expired = await backend.saveInternship('c1', await listingInput({applicationDeadline: localDate(-1)}));
    const today = await backend.saveInternship('c1', await listingInput({applicationDeadline: localDate(0)}));
    await expect(
      backend.sendScout('c1', {studentId: 's4', internshipId: expired.id, selectionReason: '', message: 'Hi'}),
    ).rejects.toMatchObject({code: 'forbidden', message: 'errors.deadline_passed'});
    await expect(
      backend.sendScout('c1', {studentId: 's4', internshipId: today.id, selectionReason: 'Figma portfolio', message: 'Hi'}),
    ).resolves.toMatchObject({status: 'pending'});
  });

  it('Task 07 ①: releases company contact to a student only after an accepted scout (or interview/accepted)', async () => {
    await login('huy');
    expect((await backend.getCompany('c1'))?.contactEmail).toBeUndefined();
    await login('sakura');
    const scout = await backend.sendScout('c1', {
      studentId: 's4',
      internshipId: 'j1',
      selectionReason: 'Figma portfolio',
      message: 'Hi',
    });
    await login('huy');
    // A pending scout releases nothing.
    expect((await backend.getCompany('c1'))?.contactEmail).toBeUndefined();
    await backend.replyScout('s4', scout.id, 'accepted');
    const released = await backend.getCompany('c1');
    expect(released?.contactEmail).toBe('hr@sakura-demo.local');
    expect(released?.contactPerson).toBe('鈴木 健太');
    // Only for that company.
    expect((await backend.getCompany('c2'))?.contactEmail).toBeUndefined();
    expect((await backend.listCompanies()).find(c => c.id === 'c1')?.contactEmail).toBe('hr@sakura-demo.local');
  });

  it('Task 13 ②: a scout needs a selection reason; checked after the authorization rules, as in SQL', async () => {
    const company = await login('sakura');
    for (const selectionReason of ['', '   ']) {
      await expect(
        backend.sendScout('c1', {studentId: 's4', internshipId: 'j1', selectionReason, message: 'Hi'}),
      ).rejects.toMatchObject({code: 'validation', message: 'errors.required_fields'});
    }
    expect((await backend.listScouts(company)).some(s => s.studentId === 's4' && s.internshipId === 'j1')).toBe(false);
  });

  it('Task 13 ⑥ / 14 ①: a pending scout opens no conversation; accepting opens one for that listing', async () => {
    const company = await login('sakura');
    const scout = await backend.sendScout('c1', {
      studentId: 's4',
      internshipId: 'j1',
      selectionReason: 'Figma portfolio',
      message: 'Would you like to talk?',
    });
    expect((await backend.listConversations(company)).some(c => c.studentId === 's4')).toBe(false);
    await expect(backend.ensureConversation(company, 's4', 'c1', 'j1')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });

    const student = await login('huy');
    const received = (await backend.listNotifications(student.id))[0];
    expect(received).toMatchObject({
      titleKey: 'notif.scout_received',
      kind: 'scout',
      linkPath: `/invitations/${scout.id}`,
      params: {scoutId: scout.id, internshipId: 'j1', internshipTitle: 'Web開発インターン'},
    });
    await expect(backend.ensureConversation(student, 's4', 'c1', 'j1')).rejects.toMatchObject({
      code: 'forbidden',
    });

    await backend.replyScout('s4', scout.id, 'accepted');
    const conversations = await backend.listConversations(student);
    expect(conversations).toHaveLength(1);
    expect(conversations[0]).toMatchObject({
      studentId: 's4',
      companyId: 'c1',
      internshipId: 'j1',
      scoutId: scout.id,
      applicationId: null,
    });
    // Accepting a scout is not an application (Task 13 ⑥).
    expect((await backend.listApplications(student)).some(a => a.studentId === 's4')).toBe(false);
    const same = await backend.ensureConversation(student, 's4', 'c1', 'j1');
    expect(same.id).toBe(conversations[0].id);
    await expect(backend.sendMessage(student, same.id, 'Thank you for the scout!')).resolves.toMatchObject({
      senderRole: 'student',
    });

    const company2 = await login('sakura');
    const replied = (await backend.listNotifications(company2.id)).find(n => n.titleKey === 'notif.scout_replied');
    expect(replied).toMatchObject({
      linkPath: `/company/messages?thread=${same.id}`,
      params: {status: 'accepted', scoutId: scout.id, internshipId: 'j1', conversationId: same.id},
    });
  });

  it('Task 14 ②: conversations are per listing; another listing of the same company needs its own connection', async () => {
    const student = await login('gakusei'); // s1: app1 -> j2 (c1); pending scout i2 -> j1 (c1)
    const conv = await backend.ensureConversation(student, 's1', 'c1', 'j2');
    expect(conv.id).toBe('conv1');
    await expect(backend.ensureConversation(student, 's1', 'c1', 'j1')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });
    // A listing of a different company is rejected.
    await expect(backend.ensureConversation(student, 's1', 'c1', 'j3')).rejects.toMatchObject({code: 'forbidden'});
    await expect(backend.ensureConversation(student, 's1', 'c1', '')).rejects.toMatchObject({code: 'validation'});
    // Non-party.
    const other = await login('minhan');
    await expect(backend.ensureConversation(other, 's1', 'c1', 'j2')).rejects.toMatchObject({code: 'forbidden'});
  });

  it('an application opens the listing conversation and links the notification to the application', async () => {
    const student = await login('huy');
    const app = await backend.createApplication(student.id, {
      internshipId: 'j1',
      selectedProjectIds: [],
      coverMessage: 'Hello',
    });
    const conv = (await backend.listConversations(student)).find(c => c.internshipId === 'j1');
    expect(conv).toMatchObject({studentId: 's4', companyId: 'c1', applicationId: app.id, scoutId: null});

    const company = await login('sakura');
    expect((await backend.listNotifications(company.id))[0]).toMatchObject({
      titleKey: 'notif.application_received',
      linkPath: `/company/applications?id=${app.id}`,
      params: {applicationId: app.id, internshipId: 'j1', internshipTitle: 'Web開発インターン'},
    });
    await expect(backend.sendMessage(company, conv!.id, 'Thanks for applying')).resolves.toMatchObject({
      senderRole: 'company',
    });
  });

  it('Task 14 ①: messages are blocked in a legacy thread without application or accepted scout', async () => {
    const seed = createSandboxSeed();
    seed.conversations.push(
      {
        id: 'conv-legacy',
        studentId: 's4',
        companyId: 'c2',
        internshipId: 'j3',
        applicationId: null,
        scoutId: null,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'conv-empty',
        studentId: 's4',
        companyId: 'c2',
        internshipId: 'j4',
        applicationId: null,
        scoutId: null,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    );
    seed.messages.push({
      id: 'msg-legacy',
      conversationId: 'conv-legacy',
      senderUserId: 'u_c2',
      senderRole: 'company',
      body: 'Legacy message',
      readAt: null,
      createdAt: '2026-12-01T00:00:00Z',
    });
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
    backend = new LocalSandboxBackend();

    const student = await login('huy');
    const ids = (await backend.listConversations(student)).map(c => c.id);
    // History is kept; an empty unconnected thread is removed (same as the migration cleanup).
    expect(ids).toContain('conv-legacy');
    expect(ids).not.toContain('conv-empty');
    await expect(backend.sendMessage(student, 'conv-legacy', 'Hello?')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });
    const company = await login('mirai');
    await expect(backend.sendMessage(company, 'conv-legacy', 'Hello?')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'errors.connection_required',
    });
  });

  it('Task 05 ② / 07 ①: avatar and logo are optional http(s) URLs of at most 2000 characters', async () => {
    const student = await login('gakusei');
    const bundle = (await backend.getStudentBundle(student.id))!;
    expect(bundle.profile.avatarUrl).toBe('');
    for (const bad of ['javascript:alert(1)', 'data:image/png;base64,AAAA', 'https://a b.png', `https://img.example.com/${'a'.repeat(2000)}`]) {
      await expect(
        backend.saveStudentProfile(student.id, {...bundle.profile, avatarUrl: bad}, bundle.skills),
      ).rejects.toMatchObject({code: 'validation', message: 'errors.image_url_invalid'});
    }
    const saved = await backend.saveStudentProfile(
      student.id,
      {...bundle.profile, avatarUrl: '  https://img.example.com/me.png  '},
      bundle.skills,
    );
    expect(saved.profile.avatarUrl).toBe('https://img.example.com/me.png');
    const cleared = await backend.saveStudentProfile(student.id, {...saved.profile, avatarUrl: ''}, bundle.skills);
    expect(cleared.profile.avatarUrl).toBe('');

    await login('sakura');
    const company = (await backend.getCompany('c1'))!;
    const {id: _id, updatedAt: _u, ...companyInput} = company;
    await expect(
      backend.saveCompanyProfile('c1', {...companyInput, logoUrl: 'ftp://logo.example.com/a.png'}),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.image_url_invalid'});
    await expect(
      backend.saveCompanyProfile('c1', {...companyInput, logoUrl: 'https://logo.example.com/a.png'}),
    ).resolves.toMatchObject({logoUrl: 'https://logo.example.com/a.png'});
  });

  it('Task 12 ⑤: validates interview dates and locations at the sandbox boundary while preserving history', async () => {
    await login('sakura');
    // Blank, invalid, and past dates rejected when scheduling an interview
    await expect(
      backend.updateApplicationStatus('c1', 'app1', {status: 'interview', interviewAt: ''}),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.interview_required'});
    await expect(
      backend.updateApplicationStatus('c1', 'app1', {status: 'interview', interviewAt: '2026-02-30T10:00:00Z'}),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.interview_invalid'});
    await expect(
      backend.updateApplicationStatus('c1', 'app1', {status: 'interview', interviewAt: '2020-01-01T10:00:00Z'}),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.interview_past'});

    // Unsafe URL schemes rejected; legitimate physical location & https URL accepted
    await expect(
      backend.updateApplicationStatus('c1', 'app1', {
        status: 'interview',
        interviewAt: '2027-01-20T07:00:00Z',
        interviewLocation: 'javascript:alert(1)',
      }),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.interview_location_invalid'});
    await expect(
      backend.updateApplicationStatus('c1', 'app1', {
        status: 'interview',
        interviewAt: '2027-01-20T07:00:00Z',
        interviewLocation: 'data:text/html,hi',
      }),
    ).rejects.toMatchObject({code: 'validation', message: 'errors.interview_location_invalid'});

    const scheduled = await backend.updateApplicationStatus('c1', 'app1', {
      status: 'interview',
      interviewAt: '2027-01-20T07:00:00Z',
      interviewLocation: 'ハノイオフィス 3F 会議室A',
      nextStepNote: '履歴書は不要です。',
    });
    expect(scheduled.interviewAt).toBe('2027-01-20T07:00:00Z');
    expect(scheduled.interviewLocation).toBe('ハノイオフィス 3F 会議室A');

    // Historical past interview timestamp can still have unrelated note/status edits
    const seed = createSandboxSeed();
    seed.applications[0].status = 'interview';
    seed.applications[0].interviewAt = '2024-05-01T07:00:00Z';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
    backend = new LocalSandboxBackend();
    await login('sakura');

    const editedNote = await backend.updateApplicationStatus('c1', 'app1', {
      status: 'interview',
      nextStepNote: 'Updated note for historical interview',
    });
    expect(editedNote.interviewAt).toBe('2024-05-01T07:00:00Z');
    expect(editedNote.nextStepNote).toBe('Updated note for historical interview');
  });
});

describe('LocalSandboxBackend interview 2 revision (migration 20261222000100)', () => {
  let backend: LocalSandboxBackend;
  const login = (identifier: string) => backend.login({identifier, password: '4444'});
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

  beforeEach(() => {
    localStorage.clear();
    backend = new LocalSandboxBackend();
  });

  it('F4 ⑤: stores the optional scout reply with the answer and shows it to the company', async () => {
    const student = await login('minhan');
    await expect(backend.replyScout(student.id, 'i1', 'accepted', 'x'.repeat(1001))).rejects.toMatchObject({
      code: 'validation',
      message: 'errors.field_too_long',
    });
    // The rejected answer changed nothing.
    expect((await backend.listScouts(student)).find(s => s.id === 'i1')).toMatchObject({status: 'pending', responseMessage: ''});

    const answered = await backend.replyScout(student.id, 'i1', 'accepted', '  ぜひ一度お話を伺いたく存じます。  ');
    expect(answered).toMatchObject({status: 'accepted', responseMessage: 'ぜひ一度お話を伺いたく存じます。'});

    const company = await login('sakura');
    expect((await backend.listScouts(company)).find(s => s.id === 'i1')?.responseMessage).toBe('ぜひ一度お話を伺いたく存じます。');
  });

  it('実践課題 ①②: deadline and criteria from the company, answer or link from the student, closed after the deadline', async () => {
    await login('sakura');
    const base = {studentId: 's1', internshipId: 'j2', title: '画面改善', description: '改善案を提出してください。', resourceUrl: ''};
    await expect(backend.createPracticalTask('c1', {...base, dueAt: '2020-01-01T00:00:00Z'})).rejects.toMatchObject({
      code: 'validation',
      message: 'errors.task_due_past',
    });
    await expect(backend.createPracticalTask('c1', {...base, evaluationCriteria: 'x'.repeat(1001)})).rejects.toMatchObject({
      message: 'errors.field_too_long',
    });
    const due = inDays(7);
    const task = await backend.createPracticalTask('c1', {...base, dueAt: due, evaluationCriteria: ' 具体性・実現可能性 '});
    expect(task).toMatchObject({dueAt: due, evaluationCriteria: '具体性・実現可能性', submissionUrl: '', status: 'waiting'});

    const student = await login('gakusei');
    await expect(backend.submitPracticalTask(student.id, task.id, ' ', ' ')).rejects.toMatchObject({
      message: 'errors.submission_required',
    });
    await expect(backend.submitPracticalTask(student.id, task.id, '回答', 'javascript:alert(1)')).rejects.toMatchObject({
      message: 'errors.submission_url_invalid',
    });
    const submitted = await backend.submitPracticalTask(student.id, task.id, '', 'https://github.com/example/answer');
    expect(submitted).toMatchObject({status: 'submitted', submission: '', submissionUrl: 'https://github.com/example/answer'});
    expect(submitted.submittedAt).not.toBe('');

    // After the deadline the student can no longer submit or change the submission.
    const stored = JSON.parse(localStorage.getItem(SANDBOX_STORE)!);
    stored.tasks.find((x: {id: string}) => x.id === task.id).dueAt = '2020-01-01T00:00:00.000Z';
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(stored));
    backend = new LocalSandboxBackend();
    const again = await login('gakusei');
    await expect(backend.submitPracticalTask(again.id, task.id, '更新', '')).rejects.toMatchObject({
      message: 'errors.task_deadline_passed',
    });
  });

  it('F2 ③ / F1 ③: stores structured pay for listings and the optional desired pay of a student', async () => {
    await login('sakura');
    const j1 = (await backend.getInternship('j1'))!;
    const {id: _id, companyId: _c, createdAt: _cr, updatedAt: _u, ...input} = j1;
    await expect(
      backend.saveInternship('c1', {...input, salaryType: 'monthly', salaryMin: null, salaryMax: null}, 'j1'),
    ).rejects.toMatchObject({message: 'errors.salary_invalid'});
    await expect(
      backend.saveInternship('c1', {...input, salaryType: 'monthly', salaryMin: 5_000_000, salaryMax: 4_000_000}, 'j1'),
    ).rejects.toMatchObject({message: 'errors.salary_invalid'});
    const saved = await backend.saveInternship(
      'c1',
      {...input, salaryType: 'hourly', salaryMin: 1200, salaryMax: 1500, salaryCurrency: 'JPY'},
      'j1',
    );
    expect(saved).toMatchObject({salaryType: 'hourly', salaryMin: 1200, salaryMax: 1500, salaryCurrency: 'JPY'});
    const unpaid = await backend.saveInternship('c1', {...input, salaryType: 'unpaid', salaryMin: 9, salaryMax: 9}, 'j1');
    expect(unpaid).toMatchObject({salaryType: 'unpaid', salaryMin: null, salaryMax: null});

    const student = await login('gakusei');
    const bundle = (await backend.getStudentBundle(student.id))!;
    expect(bundle.profile).toMatchObject({desiredSalaryMin: 4_000_000, desiredSalaryUnit: 'monthly', desiredSalaryCurrency: 'VND'});
    await expect(
      backend.saveStudentProfile(student.id, {...bundle.profile, desiredSalaryMin: 0}, bundle.skills),
    ).rejects.toMatchObject({message: 'errors.salary_invalid'});
    const cleared = await backend.saveStudentProfile(student.id, {...bundle.profile, desiredSalaryMin: null}, bundle.skills);
    expect(cleared.profile.desiredSalaryMin).toBeNull();
  });

  it('F1 ⑤ / F2 ②: validates project attachments and company selection steps', async () => {
    const student = await login('gakusei');
    const project = (await backend.getStudentBundle(student.id))!.projects[0];
    const {id: projectId, studentId: _s, createdAt: _c, updatedAt: _u, ...projectInput} = project;
    await expect(
      backend.saveProject(student.id, {...projectInput, attachments: [{title: '設計書', url: 'javascript:alert(1)'}]}, projectId),
    ).rejects.toMatchObject({message: 'errors.attachments_invalid'});
    const savedProject = await backend.saveProject(
      student.id,
      {...projectInput, attachments: [{title: ' 設計書 ', url: ' https://example.com/design.pdf '}, {title: '', url: ''}]},
      projectId,
    );
    expect(savedProject.attachments).toEqual([{title: '設計書', url: 'https://example.com/design.pdf'}]);

    await login('sakura');
    const company = (await backend.listCompanies()).find(c => c.id === 'c1')!;
    const {id: _id, updatedAt: _cu, ...companyInput} = company;
    await expect(
      backend.saveCompanyProfile('c1', {...companyInput, selectionSteps: Array.from({length: 9}, (_, i) => `step ${i}`)}),
    ).rejects.toMatchObject({message: 'errors.selection_steps_invalid'});
    const savedCompany = await backend.saveCompanyProfile('c1', {...companyInput, selectionSteps: [' 書類選考 ', '', '面接']});
    expect(savedCompany.selectionSteps).toEqual(['書類選考', '面接']);
  });

  it('upgrades browser data saved before the revision without inventing values', async () => {
    const seed = createSandboxSeed() as unknown as Record<string, Array<Record<string, unknown>>>;
    const strip = (rows: Array<Record<string, unknown>>, keys: string[]) => rows.forEach(row => keys.forEach(k => delete row[k]));
    strip(seed.students, ['desiredSalaryMin', 'desiredSalaryUnit', 'desiredSalaryCurrency']);
    strip(seed.projects, ['attachments']);
    strip(seed.companies, ['products', 'businessContent', 'mentorSystem', 'selectionSteps', 'contactMethod']);
    strip(seed.internships, ['salaryType', 'salaryMin', 'salaryMax', 'salaryCurrency']);
    strip(seed.scouts, ['responseMessage']);
    strip(seed.tasks, ['dueAt', 'evaluationCriteria', 'submissionUrl']);
    // A demo listing still holding the old free-text pay, and a listing a user created.
    const j1 = seed.internships.find(j => j.id === 'j1')!;
    j1.allowanceInfo = '月額 4,000,000 VND〜（スキル・時間に応じて調整）';
    seed.internships.push({...j1, id: 'user-listing', allowanceInfo: '交通費支給'});
    localStorage.setItem(SANDBOX_STORE, JSON.stringify(seed));
    backend = new LocalSandboxBackend();

    const upgradedJ1 = (await backend.getInternship('j1'))!;
    expect(upgradedJ1).toMatchObject({salaryType: 'monthly', salaryMin: 4_000_000, salaryCurrency: 'VND'});
    expect(upgradedJ1.allowanceInfo).toBe('スキル・稼働時間に応じて増額あり');
    // Rows that are not demo data get the column defaults (未公開), never a made-up amount.
    expect(await backend.getInternship('user-listing')).toMatchObject({
      salaryType: 'undisclosed',
      salaryMin: null,
      salaryMax: null,
      allowanceInfo: '交通費支給',
    });
    const companies = await backend.listCompanies();
    expect(companies.find(c => c.id === 'c3')).toMatchObject({products: '', selectionSteps: [], contactMethod: ''});
    expect(companies.find(c => c.id === 'c1')?.selectionSteps.length).toBeGreaterThan(0);
  });
});
