/**
 * 瀏覽器內的示範後端（只在 GitHub Pages 版本啟用）
 * 作用位置：app.config.ts 依 environment.useDemoBackend 決定是否掛上這個攔截器
 * 用途：攔截送往 Spring Boot（/quiz/...）的請求，改由 localStorage 裡的假資料庫回應，
 *       讓線上展示不需要後端也能瀏覽、填答、登入與管理問卷；本機開發不受影響
 */
import { HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { createSeedDb, DemoDb, DemoQuestion, DemoQuiz, daysFromToday } from './demo-data';

/** 假資料庫存在訪客自己的瀏覽器；版本號變動時會重新建立 */
export const DEMO_DB_KEY = 'qsdemo_demo_db_v1';

/** 讀取假資料庫，第一次進站或資料損毀時用種子資料建立 */
function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    // 解析失敗代表資料損毀，往下重建
  }
  const seed = createSeedDb();
  saveDb(seed);
  return seed;
}

function saveDb(db: DemoDb): void {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
}

/** 清除假資料庫，下次請求時會回到初始示範資料（頁首「重設示範資料」使用） */
export function resetDemoDb(): void {
  localStorage.removeItem(DEMO_DB_KEY);
}

/** 包成 HttpResponse 並延遲一點時間，讓載入狀態看起來與真實 API 相同 */
function reply(body: unknown): Observable<HttpResponse<unknown>> {
  return of(new HttpResponse({ status: 200, body })).pipe(delay(250));
}

const ok = (extra: Record<string, unknown> = {}) => ({ code: 200, message: 'success', ...extra });
const fail = (message: string) => ({ code: 400, message });

/** 管理員送來的問卷內容（CreateReq / UpdateReq）轉成資料表格式 */
function toQuiz(body: any, id: number, existing?: DemoQuiz): DemoQuiz {
  const startDate = body.startDate || existing?.startDate || daysFromToday(0);
  const endDate = body.endDate || existing?.endDate || daysFromToday(30);
  return {
    id,
    title: body.title,
    type: body.type,
    intro: body.description ?? body.intro ?? '',
    startDate,
    endDate,
    start_date: startDate,
    end_date: endDate,
    published: !!(body.is_published ?? body.published),
    participants: existing?.participants ?? 0,
    collectName: !!body.collectName,
    collectPhone: !!body.collectPhone,
    collectEmail: !!body.collectEmail,
    requireAge: !!body.requireAge,
  };
}

/** 題目清單轉成資料表格式，quiz_id 一律以這份問卷的 id 為準 */
function toQuestions(list: any[] | undefined, quizId: number): DemoQuestion[] {
  return (list ?? []).map((x, i) => ({
    quiz_id: quizId,
    question_id: Number(x.question_id) || i + 1,
    question: x.question,
    type: x.type === 'multiple' ? 'multi' : x.type,
    required: !!x.required,
    options: x.options ?? '',
    is_dependent: !!x.is_dependent,
    parent_id: x.parent_id ?? null,
  }));
}

/** 依端點名稱處理請求；回傳 null 代表不認得，交給下一個處理者 */
function handle(endpoint: string, req: HttpRequest<any>, params: URLSearchParams): Observable<HttpResponse<unknown>> | null {
  const db = loadDb();
  const body = req.body ?? {};

  switch (endpoint) {
    // ── 問卷查詢 ──
    case 'getAll':
      return reply(ok({ quizList: db.quizzes }));

    case 'get_questions_List': {
      const quizId = Number(params.get('quizId'));
      return reply(ok({ questionList: db.questions.filter((x) => x.quiz_id === quizId) }));
    }

    // ── 會員 ──
    case 'login': {
      const user = db.users.find((u) => u.email === params.get('email') && u.password === params.get('password'));
      if (!user) return reply(fail('帳號或密碼錯誤（示範帳號密碼皆為 demo1234）'));
      const { password, role, ...profile } = user; // 不把密碼回傳給前端
      return reply(ok({ role, user: profile }));
    }

    case 'register': {
      if (db.users.some((u) => u.email === body.email)) return reply(fail('此 Email 已被註冊'));
      db.users.push({
        name: body.name ?? '', email: body.email, phone: body.phone ?? '',
        password: body.password, role: 'user', avatar: '', joinDate: daysFromToday(0),
      });
      saveDb(db);
      return reply(ok());
    }

    case 'update_profile': {
      const user = db.users.find((u) => u.email === body.email);
      if (!user) return reply(fail('找不到此會員'));
      Object.assign(user, { name: body.name ?? user.name, phone: body.phone ?? user.phone, avatar: body.avatar ?? user.avatar });
      saveDb(db);
      return reply(ok());
    }

    case 'change_password': {
      const user = db.users.find((u) => u.email === params.get('email'));
      if (!user || user.password !== params.get('oldPwd')) return reply(fail('舊密碼不正確'));
      user.password = params.get('newPwd') ?? user.password;
      saveDb(db);
      return reply(ok());
    }

    case 'upload_avatar':
      // 頭像由元件自行轉成 Base64 存在瀏覽器，這裡只需回應成功
      return reply(ok());

    // ── 填答 ──
    case 'fillin': {
      const quizId = Number(body.quizId);
      // 與後端「問卷＋email」複合主鍵相同：同一個 email 不能重複填同一份問卷
      if (body.email && db.fillins.some((f) => f.quizId === quizId && f.email === body.email)) {
        return reply(fail('此 Email 已填寫過這份問卷'));
      }
      db.fillins.push({ quizId, email: body.email ?? '', name: body.name ?? '', phone: body.phone ?? '', age: body.age ?? 0, answerVoList: body.answerVoList ?? [] });
      const target = db.quizzes.find((x) => x.id === quizId);
      if (target) target.participants += 1;
      saveDb(db);
      return reply(ok());
    }

    case 'get_history': {
      const email = params.get('email');
      const ids = new Set(db.fillins.filter((f) => f.email === email).map((f) => f.quizId));
      return reply(ok({ quizList: db.quizzes.filter((x) => ids.has(x.id)) }));
    }

    case 'feedback': {
      const record = db.fillins.find((f) => f.quizId === Number(body.quizId) && f.email === body.email);
      if (!record) return reply(fail('查無填答紀錄'));
      return reply(ok({ ...record }));
    }

    // ── 後台管理 ──
    case 'create': {
      const id = Math.max(0, ...db.quizzes.map((x) => x.id)) + 1;
      db.quizzes.push(toQuiz(body, id));
      db.questions.push(...toQuestions(body.questionsList, id));
      saveDb(db);
      return reply(ok());
    }

    case 'update': {
      const id = Number(body.id);
      const index = db.quizzes.findIndex((x) => x.id === id);
      if (index < 0) return reply(fail('找不到此問卷'));
      db.quizzes[index] = toQuiz(body, id, db.quizzes[index]);
      // 與後端相同：先清除舊題目再寫入新題目
      db.questions = db.questions.filter((x) => x.quiz_id !== id).concat(toQuestions(body.questionsList, id));
      saveDb(db);
      return reply(ok());
    }

    case 'delete':
    case 'delete_single': {
      const ids = new Set<number>(endpoint === 'delete' ? (body.quizIdList ?? []).map(Number) : [Number(params.get('quizId'))]);
      db.quizzes = db.quizzes.filter((x) => !ids.has(x.id));
      db.questions = db.questions.filter((x) => !ids.has(x.quiz_id));
      db.fillins = db.fillins.filter((f) => !ids.has(f.quizId));
      saveDb(db);
      return reply(ok());
    }

    case 'publish':
    case 'unpublish': {
      const target = db.quizzes.find((x) => x.id === Number(params.get('id')));
      if (!target) return reply(fail('找不到此問卷'));
      target.published = endpoint === 'publish';
      saveDb(db);
      return reply(ok());
    }

    default:
      return null;
  }
}

/** 攔截器本體：只處理 /quiz/ 底下的 API，其餘請求（例如靜態資源）照常送出 */
export const demoBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const url = new URL(req.urlWithParams, window.location.origin);
  const match = url.pathname.match(/\/quiz\/([^/]+)$/);
  if (!match) return next(req);

  const response = handle(match[1], req, url.searchParams);
  return response ?? next(req);
};
