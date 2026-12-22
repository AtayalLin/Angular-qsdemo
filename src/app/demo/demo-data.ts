/**
 * 線上展示用的示範資料（只在 GitHub Pages 版本載入）
 * 作用位置：demo-backend.interceptor.ts 第一次啟動時用它建立瀏覽器內的假資料庫
 * 用途：讓沒有後端的訪客也能瀏覽、填答、登入會員中心與後台
 */

/** 以「今天」為基準推算日期，避免示範資料隨時間全部過期 */
export function daysFromToday(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 後端 Quiz 資料表的欄位（同時提供 camelCase 與 snake_case，與真實 API 一致） */
export interface DemoQuiz {
  id: number;
  title: string;
  type: string;
  intro: string;
  startDate: string;
  endDate: string;
  start_date: string;
  end_date: string;
  published: boolean;
  participants: number;
  collectName: boolean;
  collectPhone: boolean;
  collectEmail: boolean;
  requireAge: boolean;
}

/** 後端 Question 資料表的欄位：選項以分號串接，複選題 type 為 multi */
export interface DemoQuestion {
  quiz_id: number;
  question_id: number;
  question: string;
  type: 'single' | 'multi' | 'text';
  required: boolean;
  options: string;
  is_dependent: boolean;
  parent_id: number | null;
}

/** 後端 User 資料表的欄位（密碼只存在訪客自己的瀏覽器） */
export interface DemoUser {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'admin' | 'user';
  avatar: string;
  joinDate: string;
}

/** 一筆填答紀錄：對應 /fillin 送出的 FillinReq */
export interface DemoFillin {
  quizId: number;
  email: string;
  name: string;
  phone: string;
  age: number;
  answerVoList: { question: DemoQuestion; answer: string }[];
}

export interface DemoDb {
  quizzes: DemoQuiz[];
  questions: DemoQuestion[];
  users: DemoUser[];
  fillins: DemoFillin[];
}

/** 示範帳號：README 與頁面提示會列出，密碼相同方便試用 */
export const DEMO_PASSWORD = 'demo1234';
export const DEMO_ADMIN_EMAIL = 'admin@example.com';
export const DEMO_MEMBER_EMAIL = 'member@example.com';

/** 建立一份問卷（開始、結束日期以今天為基準的天數表示） */
function quiz(
  id: number,
  title: string,
  type: string,
  intro: string,
  startOffset: number,
  endOffset: number,
  published: boolean,
  participants: number,
  collect: { name?: boolean; phone?: boolean; email?: boolean; age?: boolean } = {},
): DemoQuiz {
  const startDate = daysFromToday(startOffset);
  const endDate = daysFromToday(endOffset);
  return {
    id,
    title,
    type,
    intro,
    startDate,
    endDate,
    start_date: startDate,
    end_date: endDate,
    published,
    participants,
    collectName: collect.name ?? true,
    collectPhone: collect.phone ?? false,
    collectEmail: collect.email ?? true,
    requireAge: collect.age ?? false,
  };
}

/** 建立一道題目：options 傳陣列，存成後端的分號字串格式 */
function q(
  quizId: number,
  questionId: number,
  question: string,
  type: DemoQuestion['type'],
  options: string[] = [],
  required = true,
): DemoQuestion {
  return {
    quiz_id: quizId,
    question_id: questionId,
    question,
    type,
    required,
    options: options.join(';'),
    is_dependent: false,
    parent_id: null,
  };
}

/** 產生初始資料庫：6 份問卷涵蓋「已發佈填答中、已過期、未發佈草稿」三種狀態 */
export function createSeedDb(): DemoDb {
  const quizzes: DemoQuiz[] = [
    quiz(1, '餐廳用餐滿意度調查', '滿意度', '感謝您的光臨！請花一分鐘告訴我們這次用餐的感受。', -10, 20, true, 128, { age: true }),
    quiz(2, '外送平台使用習慣調查', '市場調查', '了解大家點外送的頻率與在意的因素，作為新服務規劃參考。', -5, 30, true, 86),
    quiz(3, '線上課程學習回饋', '回饋', '課程告一段落，請分享您的學習心得與建議。', -3, 14, true, 42, { phone: true }),
    quiz(4, '年終尾牙活動報名', '活動', '尾牙即將舉辦，請填寫出席意願與餐點需求。', -1, 10, true, 57),
    quiz(5, '暑期營隊滿意度調查', '滿意度', '暑期營隊已結束，這份問卷保留作為已過期的示範。', -60, -30, true, 203),
    quiz(6, '新品口味票選（草稿）', '問卷', '尚未發佈的草稿問卷，只有管理員看得到「未發佈」狀態。', 3, 33, false, 0),
  ];

  const questions: DemoQuestion[] = [
    q(1, 1, '整體用餐體驗', 'single', ['非常滿意', '滿意', '普通', '不滿意']),
    q(1, 2, '最喜歡的餐點類型（可複選）', 'multi', ['主餐', '前菜', '甜點', '飲品']),
    q(1, 3, '服務人員的態度', 'single', ['非常好', '好', '普通', '需要改進']),
    q(1, 4, '其他建議', 'text', [], false),

    q(2, 1, '每週點外送的次數', 'single', ['0 次', '1–2 次', '3–5 次', '6 次以上']),
    q(2, 2, '選擇餐廳時最在意的因素（可複選）', 'multi', ['價格', '外送時間', '評價', '優惠活動']),
    q(2, 3, '最常使用的時段', 'single', ['早餐', '午餐', '下午茶', '晚餐', '宵夜']),

    q(3, 1, '課程難易度', 'single', ['太簡單', '剛好', '有點難', '太難']),
    q(3, 2, '最有收穫的單元（可複選）', 'multi', ['Angular 元件', 'RxJS', '路由', '表單驗證', 'HTTP 串接']),
    q(3, 3, '想對講師說的話', 'text', [], false),

    q(4, 1, '是否出席', 'single', ['出席', '不克出席']),
    q(4, 2, '餐點需求', 'single', ['葷食', '素食', '不吃牛']),
    q(4, 3, '想參加的活動（可複選）', 'multi', ['抽獎', '表演', '摸彩', '合照']),

    q(5, 1, '營隊整體滿意度', 'single', ['非常滿意', '滿意', '普通', '不滿意']),
    q(5, 2, '明年還想參加嗎', 'single', ['想', '不一定', '不想']),

    q(6, 1, '最想吃到的新口味', 'single', ['抹茶紅豆', '黑糖珍珠', '芒果百香']),
    q(6, 2, '可接受的價格', 'single', ['60 元以下', '60–80 元', '80 元以上']),
  ];

  const users: DemoUser[] = [
    { name: '示範管理員', email: DEMO_ADMIN_EMAIL, phone: '', password: DEMO_PASSWORD, role: 'admin', avatar: '', joinDate: daysFromToday(-90) },
    { name: '示範會員', email: DEMO_MEMBER_EMAIL, phone: '', password: DEMO_PASSWORD, role: 'user', avatar: '', joinDate: daysFromToday(-30) },
  ];

  // 示範會員已填過兩份問卷（一份仍開放、一份已過期），讓會員中心有歷史紀錄可看
  const answer = (quizId: number, questionId: number, value: string) => ({
    question: questions.find((x) => x.quiz_id === quizId && x.question_id === questionId)!,
    answer: value,
  });
  const fillins: DemoFillin[] = [
    {
      quizId: 1, email: DEMO_MEMBER_EMAIL, name: '示範會員', phone: '', age: 28,
      answerVoList: [answer(1, 1, '滿意'), answer(1, 2, '主餐;甜點'), answer(1, 3, '非常好'), answer(1, 4, '甜點很好吃，下次會再來。')],
    },
    {
      quizId: 5, email: DEMO_MEMBER_EMAIL, name: '示範會員', phone: '', age: 28,
      answerVoList: [answer(5, 1, '非常滿意'), answer(5, 2, '想')],
    },
  ];

  return { quizzes, questions, users, fillins };
}
