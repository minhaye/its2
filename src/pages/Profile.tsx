import {useState, type FormEvent} from 'react';
import {useNavigate} from 'react-router-dom';
import {ButtonLink, Field, Heading} from '../components/ui';
import {useApp} from '../state/AppContext';
import type {Student} from '../types';

export default function Profile() {
  const {student} = useApp();
  return <ProfileForm key={student.id} student={student} />;
}

function ProfileForm({student}: {student: Student}) {
  const {t, saveProfile} = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({...student});
  const change = (key: keyof Student) => (value: string) => setForm(current => ({...current, [key]: value}));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const {id: _, ...values} = form;
    const trimmed = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])) as Omit<Student, 'id'>;
    if (!trimmed.name || !trimmed.major) return;
    if (saveProfile(trimmed)) navigate(`/portfolio?student=${encodeURIComponent(student.id)}`);
  }
  return <>
    <Heading title="プロフィール編集" description="経験がなくても登録できます。得意なことや学びたいことを紹介しましょう。" />
    <section className="panel"><form className="form-grid" onSubmit={submit}>
      <Field name="name" label="名前 *" value={form.name} onChange={change('name')} required maxLength={60} />
      <Field name="major" label="専攻 *" value={form.major} onChange={change('major')} required maxLength={100} />
      <div className="field"><label htmlFor="profile-year">{t('学年')}</label><select id="profile-year" name="year" value={form.year} onChange={event => change('year')(event.target.value)}>
        {['', '1年', '2年', '3年', '4年', '修士1年', '修士2年'].map(value => <option key={value} value={value}>{t(value || '選択してください')}</option>)}
      </select></div>
      <Field name="skills" label="スキル" value={form.skills} onChange={change('skills')} maxLength={250} placeholder="例: HTML, Python, Git" />
      <Field name="goal" label="希望する実習・将来の目標" value={form.goal} onChange={change('goal')} multiline full maxLength={1000} placeholder="どんな仕事を学びたいですか" />
      <Field name="about" label="自己紹介" value={form.about} onChange={change('about')} multiline full maxLength={1500} placeholder="授業や興味のあることを書いてください" />
      <div className="field full"><div className="form-actions"><button className="btn primary" type="submit">{t('保存する')}</button><ButtonLink to={`/portfolio?student=${encodeURIComponent(student.id)}`}>{t('公開プロフィールを確認')}</ButtonLink></div></div>
    </form></section>
  </>;
}
