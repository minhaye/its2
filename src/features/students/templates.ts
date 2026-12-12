import {SKILL_IDS} from '../skills/catalog';
import type {StudentSkillItem} from '../types';
import type {DbWorkMode} from '../../lib/database.types';

export interface ProfileTemplate {
  id: string;
  titleJa: string;
  titleVi: string;
  summaryJa: string;
  summaryVi: string;
  majorJa: string;
  majorVi: string;
  careerGoalJa: string;
  careerGoalVi: string;
  bioJa: string;
  bioVi: string;
  desiredRoles: string[];
  desiredIndustries: string[];
  preferredWorkModes: DbWorkMode[];
  durationPreference: '1-2months' | '3months' | '6months+' | 'flexible';
  weeklyHours: number;
  skills: Array<Pick<StudentSkillItem, 'skillId' | 'selfLevel' | 'practiceMonths' | 'note'>>;
}

export const PROFILE_TEMPLATES: ProfileTemplate[] = [
  {
    id: 'frontend-starter',
    titleJa: 'Webフロントエンド入門',
    titleVi: 'Khởi đầu Web Frontend',
    summaryJa: 'HTML/CSS/Reactの授業課題から始める標準テンプレート',
    summaryVi: 'Mẫu chuẩn bắt đầu từ bài tập môn học HTML/CSS/React',
    majorJa: 'ベトナム日本IT',
    majorVi: 'CNTT Việt – Nhật',
    careerGoalJa: 'ユーザーにとって使いやすいWeb画面の設計とフロントエンド開発を実践で学びたいです。',
    careerGoalVi: 'Tôi muốn học thực hành thiết kế giao diện web thân thiện và lập trình frontend cùng đội ngũ kỹ sư.',
    bioJa: '実務経験はまだありませんが、大学の授業や個人制作でWeb画面を実装し、GitHubでコードを管理しています。',
    bioVi: 'Chưa có kinh nghiệm đi làm thực tế nhưng tôi đã thực hành xây dựng giao diện web trong môn học và quản lý mã nguồn bằng GitHub.',
    desiredRoles: ['Web Frontend Intern'],
    desiredIndustries: ['web_software'],
    preferredWorkModes: ['hybrid', 'online'],
    durationPreference: '3months',
    weeklyHours: 24,
    skills: [
      {skillId: SKILL_IDS.HTML, selfLevel: 3, practiceMonths: 6, note: ''},
      {skillId: SKILL_IDS.CSS, selfLevel: 3, practiceMonths: 6, note: ''},
      {skillId: SKILL_IDS.JAVASCRIPT, selfLevel: 3, practiceMonths: 4, note: ''},
      {skillId: SKILL_IDS.REACT, selfLevel: 2, practiceMonths: 3, note: ''},
      {skillId: SKILL_IDS.GIT, selfLevel: 2, practiceMonths: 4, note: ''},
    ],
  },
  {
    id: 'backend-starter',
    titleJa: 'バックエンド・API開発入門',
    titleVi: 'Khởi đầu Backend & API',
    summaryJa: 'Java/Node.jsとSQLの基礎をアピールするテンプレート',
    summaryVi: 'Mẫu làm nổi bật nền tảng Java/Node.js và cơ sở dữ liệu SQL',
    majorJa: 'コンピュータサイエンス',
    majorVi: 'Khoa học máy tính',
    careerGoalJa: 'API設計とデータベース処理を基礎から学び、堅牢なサーバーサイド開発に貢献したいです。',
    careerGoalVi: 'Tôi muốn học thiết kế REST API và xử lý cơ sở dữ liệu từ nền tảng để đóng góp vào phát triển backend.',
    bioJa: '授業のシステム開発課題でAPIとSQLを担当しました。エラーの原因を調査して最後まで解決する粘り強さが強みです。',
    bioVi: 'Tôi từng đảm nhận phần API và SQL trong đồ án môn học, có thế mạnh tự tìm hiểu lỗi và giải quyết vấn đề đến cùng.',
    desiredRoles: ['Backend Developer Intern'],
    desiredIndustries: ['web_software', 'cloud_enterprise'],
    preferredWorkModes: ['hybrid', 'offline'],
    durationPreference: '3months',
    weeklyHours: 24,
    skills: [
      {skillId: SKILL_IDS.JAVA, selfLevel: 3, practiceMonths: 6, note: ''},
      {skillId: SKILL_IDS.SQL, selfLevel: 3, practiceMonths: 5, note: ''},
      {skillId: SKILL_IDS.REST_API, selfLevel: 2, practiceMonths: 3, note: ''},
      {skillId: SKILL_IDS.GIT, selfLevel: 2, practiceMonths: 4, note: ''},
    ],
  },
  {
    id: 'data-starter',
    titleJa: 'データ分析・Python入門',
    titleVi: 'Khởi đầu Phân tích dữ liệu & Python',
    summaryJa: 'Python・SQLを用いたデータ整理・可視化向けテンプレート',
    summaryVi: 'Mẫu dành cho sinh viên học Python, SQL và trực quan hóa dữ liệu',
    majorJa: 'データサイエンス・IT',
    majorVi: 'Khoa học dữ liệu & CNTT',
    careerGoalJa: 'データの集計・可視化から課題を発見し、意思決定に役立つレポート作成を体験したいです。',
    careerGoalVi: 'Tôi muốn trải nghiệm làm sạch, tổng hợp dữ liệu và lập báo cáo hỗ trợ ra quyết định.',
    bioJa: '授業や自主学習でPythonとSQLを使い、公開データの分析・グラフ化に取り組んでいます。',
    bioVi: 'Tôi đang tự học và thực hành Python cùng SQL qua các bài phân tích tập dữ liệu mở.',
    desiredRoles: ['Data Analyst Intern'],
    desiredIndustries: ['data_ai'],
    preferredWorkModes: ['online', 'hybrid'],
    durationPreference: '3months',
    weeklyHours: 20,
    skills: [
      {skillId: SKILL_IDS.PYTHON, selfLevel: 3, practiceMonths: 5, note: ''},
      {skillId: SKILL_IDS.SQL, selfLevel: 3, practiceMonths: 4, note: ''},
      {skillId: SKILL_IDS.DATA_ANALYSIS, selfLevel: 2, practiceMonths: 3, note: ''},
    ],
  },
  {
    id: 'qa-ui-starter',
    titleJa: 'QAテスト・UI改善入門',
    titleVi: 'Khởi đầu Kiểm thử QA & Thiết kế UI',
    summaryJa: '未経験から品質保証やUI設計に挑戦しやすいテンプレート',
    summaryVi: 'Mẫu phù hợp cho sinh viên mới bắt đầu với QA testing hoặc thiết kế UI',
    majorJa: '情報システム',
    majorVi: 'Hệ thống thông tin',
    careerGoalJa: 'ユーザー視点に立ったUI改善やテストケース作成を通じて、品質の高いサービスづくりを学びたいです。',
    careerGoalVi: 'Tôi muốn học cách đảm bảo chất lượng phần mềm và cải thiện trải nghiệm người dùng qua test case và thiết kế UI.',
    bioJa: 'チーム課題では画面設計や動作確認、ドキュメント整理を担当することが多いです。丁寧な確認と報連相を心がけています。',
    bioVi: 'Trong bài tập nhóm, tôi thường phụ trách thiết kế màn hình, kiểm tra lỗi và tổng hợp tài liệu một cách cẩn thận.',
    desiredRoles: ['QA / Testing Intern', 'UI/UX Intern'],
    desiredIndustries: ['qa_testing', 'ui_ux_design'],
    preferredWorkModes: ['online', 'hybrid'],
    durationPreference: '1-2months',
    weeklyHours: 16,
    skills: [
      {skillId: SKILL_IDS.FIGMA, selfLevel: 3, practiceMonths: 4, note: ''},
      {skillId: SKILL_IDS.SOFTWARE_TESTING, selfLevel: 2, practiceMonths: 3, note: ''},
      {skillId: SKILL_IDS.TEAMWORK, selfLevel: 4, practiceMonths: 12, note: ''},
      {skillId: SKILL_IDS.COMMUNICATION, selfLevel: 3, practiceMonths: 12, note: ''},
    ],
  },
];

// Profile completeness moved to ./completeness (Task 15 ⑦: five groups, projects not required).
export {
  computeStudentCompleteness,
  type CompletenessCheckItem,
  type CompletenessField,
  type CompletenessGroupId,
  type StudentCompletenessResult,
} from './completeness';
