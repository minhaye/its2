const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const STORE = 'ichichi_phase1_demo_data_v1';
const SESSION = 'ichichi_phase1_demo_session_v1';
const LANG = 'ichichi_phase1_language_v1';
const html = fs.readFileSync(path.join(__dirname, '..', 'migration', 'original.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Minimal DOM adapter: exercise the application's routes and event handlers,
// without adding browser dependencies to this single-file project.
function boot(hash = '', initial = {}) {
  const storage = new Map(Object.entries(initial));
  const app = {innerHTML: '', querySelectorAll: () => []};
  const location = {hash};
  const document = {
    documentElement: {},
    getElementById: id => id === 'app' ? app : null,
    createTreeWalker: () => ({nextNode: () => null}),
    addEventListener() {},
  };
  const context = vm.createContext({
    document, location, NodeFilter: {SHOW_TEXT: 4},
    URLSearchParams, Intl, Date,
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    history: {
      replaceState: (_, __, url) => {location.hash = url;},
      pushState: (_, __, url) => {location.hash = url;},
    },
    window: {addEventListener() {}, confirm: () => true, alert: assert.fail},
    FormData: class {constructor(form) {this.get = key => form.values[key];}},
  });
  vm.runInContext(script.replace(/\}\)\(\);\s*$/, `
    globalThis.api = {
      go, onClick, onChange, onSubmit, setLanguage, viText,
      get db(){return db}, get session(){return session}
    };
  })();`), context);
  const api = context.api;
  return {
    api, app, location, storage, document,
    click: dataset => api.onClick({target: {closest: () => ({dataset})}}),
    switchStudent: value => api.onChange({target: {id: 'actor-select', value}}),
    submit: (id, values, dataset = {}) => api.onSubmit({
      target: {getAttribute: () => id, reportValidity: () => true, values, dataset},
      preventDefault() {},
    }),
  };
}

test('opens student home and redirects all retired routes', () => {
  for (const hash of ['', '#C00', '#E01', '#E02', '#E03', '#E04', '#E05', '#E06', '#E07', '#unknown']) {
    const app = boot(hash, {[SESSION]: JSON.stringify({role: 'company', studentId: 's2', companyId: 'c1'})});
    assert.equal(app.location.hash, '#S01');
    assert.equal(app.api.session.studentId, 's2');
    assert.match(app.app.innerHTML, /href="#S01" class="brand"/);
    assert.doesNotMatch(app.app.innerHTML, /#E0|choose-role|企業メニュー|役割を変更|企業側の操作/);
  }
});

test('all student screens and public profiles still render for every student', () => {
  const app = boot();
  for (const student of app.api.db.students) {
    app.switchStudent(student.id);
    for (const route of ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'P01']) {
      app.api.go(route, {student: student.id, id: 'i1', job: 'j1'});
      assert.match(app.app.innerHTML, /<main class="content">/);
      assert.doesNotMatch(app.app.innerHTML, /#E0|企業側の操作|choose-role/);
    }
  }
});

test('preserves stored data, profile edits and project create/edit/delete', () => {
  const baseline = boot();
  baseline.api.db.students[0].name = 'Existing student';
  const stored = JSON.stringify(baseline.api.db);
  const app = boot('#S02', {[STORE]: stored});
  assert.equal(JSON.stringify(app.api.db), stored);
  app.submit('profile-form', {name: 'Edited student', major: 'IT', year: '3年', skills: 'JS', goal: 'Learn', about: 'Student'});
  assert.equal(app.api.db.students[0].name, 'Edited student');
  assert.match(app.location.hash, /^#P01/);
  app.submit('project-form', {title: 'New project', description: 'Description', role: 'Developer', tech: 'JS'});
  const project = app.api.db.projects.at(-1);
  assert.equal(project.studentId, 's1');
  app.submit('project-form', {id: project.id, title: 'Updated project', description: 'Updated', role: 'Developer'});
  assert.equal(app.api.db.projects.at(-1).title, 'Updated project');
  app.click({action: 'delete-project', id: project.id});
  assert.ok(!app.api.db.projects.some(p => p.id === project.id));
  const reloaded = boot('#S01', Object.fromEntries(app.storage));
  assert.equal(reloaded.api.db.students[0].name, 'Edited student');
  assert.equal(JSON.stringify(app.api.db.companies), JSON.stringify(baseline.api.db.companies));
  assert.equal(JSON.stringify(app.api.db.evaluations), JSON.stringify(baseline.api.db.evaluations));
});

test('student replies and task submissions persist; other students cannot modify them', () => {
  const app = boot();
  app.click({action: 'reply', id: 'i1', status: 'accepted'});
  assert.equal(app.api.db.invitations[0].status, 'pending');
  app.switchStudent('s2');
  for (const status of ['accepted', 'declined']) {
    app.click({action: 'reply', id: 'i1', status});
    assert.equal(app.api.db.invitations[0].status, status);
  }
  app.submit('submission-form', {submission: 'Not mine'}, {task: 't1'});
  assert.equal(app.api.db.tasks[0].status, 'waiting');
  app.switchStudent('s3');
  app.submit('submission-form', {submission: 'My answer'}, {task: 't1'});
  assert.equal(app.api.db.tasks[0].submission, 'My answer');
  assert.equal(app.api.db.tasks[0].status, 'submitted');
  const reloaded = boot('#S07', Object.fromEntries(app.storage));
  assert.equal(reloaded.api.session.studentId, 's3');
  assert.equal(reloaded.api.db.tasks[0].submission, 'My answer');
});

test('retired company forms do not mutate data', () => {
  const app = boot();
  const before = JSON.stringify(app.api.db);
  for (const form of ['job-form', 'eval-form', 'invite-form', 'task-form', 'task-feedback-form']) {
    app.submit(form, {title: 'Not allowed'}, {task: 't1'});
  }
  app.click({action: 'choose-role', role: 'company'});
  assert.equal(JSON.stringify(app.api.db), before);
  assert.equal(app.location.hash, '#S01');
});

test('language and reset retain the student-only flow', () => {
  const app = boot();
  app.api.setLanguage('vi');
  assert.equal(app.document.documentElement.lang, 'vi');
  assert.equal(app.storage.get(LANG), 'vi');
  assert.equal(app.api.viText('課題を提出しました。'), 'Đã nộp bài.');
  app.api.setLanguage('ja');
  assert.equal(app.document.documentElement.lang, 'ja');
  app.switchStudent('s3');
  app.click({action: 'reset'});
  assert.equal(app.location.hash, '#S01');
  assert.equal(app.api.session.studentId, 's1');
  assert.doesNotMatch(app.app.innerHTML, /#E0|choose-role/);
});
