// 데이터 계층: config.js에 Supabase 주소가 비어 있으면 시연 모드(localStorage),
// 채워져 있으면 Supabase를 씁니다. 화면 코드는 둘 중 무엇인지 모릅니다.
import { CONFIG } from "./config.js";
import { buildDemo } from "./demo-data.js";
import { DEFAULT_SETTINGS, rates, creditLimit } from "./economy.js";

const uid = () => Math.random().toString(36).slice(2, 10);
const nowIso = () => new Date().toISOString();

/* ===================== 시연 모드 ===================== */
const KEY = "gyeongse-demo";
function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

class DemoStore {
  constructor() {
    this.mode = "demo";
    let db = null;
    try { db = JSON.parse(safeGet(KEY)); } catch {}
    if (!db || db.version !== 8) db = buildDemo();
    this.db = db; this.save();
    let s = null; try { s = JSON.parse(sessionStorage.getItem(KEY + "-s")); } catch {}
    this.session = s;
  }
  save() { safeSet(KEY, JSON.stringify(this.db)); }
  setSession(s) { this.session = s; try { sessionStorage.setItem(KEY + "-s", JSON.stringify(s)); } catch {} }
  reset() { this.db = buildDemo(); this.save(); }

  async teacherLogin() { const c = this.db.classes[0]; this.setSession({ role: "teacher", classId: c.id, name: "시연 교사" }); return this.session; }
  async teacherSignUp() { return this.teacherLogin(); }
  async studentLogin(code, number, pin) {
    const c = this.db.classes.find((x) => x.code.toUpperCase() === String(code).trim().toUpperCase());
    if (!c) throw new Error("학급 코드를 찾을 수 없어요.");
    const s = this.db.students.find((x) => x.classId === c.id && x.number === Number(number));
    if (!s || s.pin !== String(pin)) throw new Error("번호나 비밀번호가 맞지 않아요.");
    this.setSession({ role: "student", classId: c.id, studentId: s.id, name: `${s.number}번 ${s.nickname}` });
    return this.session;
  }
  async logout() { this.setSession(null); }

  async myClasses() { return this.db.classes; }
  async createClass() { throw new Error("시연 모드에서는 학급을 새로 만들 수 없어요."); }
  async getClass(id) { return this.db.classes.find((c) => c.id === id); }
  async updateClass(id, patch) { Object.assign(this.db.classes.find((c) => c.id === id), patch); this.save(); }
  async students(classId) { return this.db.students.filter((s) => s.classId === classId).sort((a, b) => a.number - b.number); }
  async updateStudent(id, patch) { Object.assign(this.db.students.find((s) => s.id === id), patch); this.save(); }

  async questions(classId) { return this.db.questions.filter((q) => q.classId === classId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async addQuestion(q) { const r = { id: uid(), createdAt: nowIso(), picked: false, ...q }; this.db.questions.push(r); this.save(); return r; }
  async updateQuestion(id, patch) { Object.assign(this.db.questions.find((q) => q.id === id), patch); this.save(); }
  async deleteQuestion(id) { this.db.questions = this.db.questions.filter((q) => q.id !== id); this.save(); }

  async practices(classId) { return this.db.practices.filter((p) => p.classId === classId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async addPractice(p) { const r = { id: uid(), createdAt: nowIso(), ...p }; this.db.practices.push(r); this.save(); return r; }

  async ratings(classId) { return this.db.ratings.filter((r) => r.classId === classId); }
  async setRating(classId, studentId, value, level) {
    const r = this.db.ratings.find((x) => x.classId === classId && x.studentId === studentId && x.value === value);
    if (r) r.level = level; else this.db.ratings.push({ classId, studentId, value, level });
    this.save();
  }

  async tx(classId) { return this.db.tx.filter((t) => t.classId === classId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async addTx(rows) { const t = nowIso(); rows.forEach((r) => this.db.tx.push({ id: uid(), createdAt: t, ...r })); this.save(); }

  async units() { return this.db.units; }
  async saveUnit(u) { const i = this.db.units.findIndex((x) => x.id === u.id); if (i >= 0) this.db.units[i] = u; else this.db.units.push(u); this.save(); }

  /* ----- 학교 화폐(다산 은행) ----- */
  async settings() { return { ...DEFAULT_SETTINGS, ...this.db.settings }; }
  async rateLog() { return this.db.rateLog; }
  async saveSettings(p) {
    const old = this.db.settings.baseRate;
    Object.assign(this.db.settings, p);
    if (p.baseRate !== undefined && Number(p.baseRate) !== Number(old)) this.db.rateLog.push({ week: this.db.settings.week, rate: Number(p.baseRate) });
    this.save();
  }
  async shop() { return this.db.shop; }
  async saveItem(it) {
    const cur = this.db.shop.find((x) => x.id === it.id);
    if (cur) { if (Number(it.price) !== cur.price) cur.history.push({ week: this.db.settings.week, price: Number(it.price) }); cur.name = it.name; cur.price = Number(it.price); }
    else this.db.shop.push({ id: uid(), name: it.name, price: Number(it.price), history: [{ week: this.db.settings.week, price: Number(it.price) }] });
    this.save();
  }
  async deleteItem(id) { this.db.shop = this.db.shop.filter((x) => x.id !== id); this.save(); }
  async deposits(classId) { return this.db.deposits.filter((x) => x.classId === classId); }
  async loans(classId) { return this.db.loans.filter((x) => x.classId === classId); }
  wallet(sid) { return this.db.tx.filter((t) => t.studentId === sid && t.account === "wallet").reduce((a, t) => a + t.amount, 0); }
  stu(sid) { return this.db.students.find((x) => x.id === sid); }
  grade(sid) { return this.db.classes.find((c) => c.id === this.stu(sid).classId).grade; }
  push(rows) { const t = nowIso(); rows.forEach((r) => this.db.tx.push({ id: uid(), createdAt: t, ...r })); }

  // 교사 지급: 월급·수당은 소득세를 떼고(원천징수) 지갑에, 세금은 학급 공공재 기금으로
  async pay({ classId, studentIds, amount, kind, memo, taxed }) {
    const rate = taxed ? this.db.settings.incomeTax : 0;
    studentIds.forEach((sid) => {
      const tax = Math.floor((amount * rate) / 100);
      const rows = [{ classId, studentId: sid, account: "wallet", amount, kind, memo }];
      if (tax) rows.push({ classId, studentId: sid, account: "wallet", amount: -tax, kind: "소득세", memo: `원천징수 ${rate}%` }, { classId, studentId: null, account: "tax", amount: tax, kind: "소득세", memo: `${this.stu(sid).number}번 소득세` });
      this.push(rows);
    });
    this.save();
  }
  async openDeposit(sid, amount, weeks, compound) {
    const st = this.stu(sid), S = this.db.settings;
    if (amount <= 0 || amount > this.wallet(sid)) throw new Error("지갑에 있는 만큼만 예금할 수 있어요.");
    if (compound && this.grade(sid) < S.compoundFrom) throw new Error(`복리 예금은 ${S.compoundFrom}학년부터예요.`);
    const rate = rates(S).deposit;
    this.push([{ classId: st.classId, studentId: sid, account: "wallet", amount: -amount, kind: "정기예금", memo: `${weeks}주 ${compound ? "복리" : "단리"} 예금 가입 (주 ${rate}%)` }]);
    this.db.deposits.push({ id: uid(), classId: st.classId, studentId: sid, principal: amount, rate, weeks, left: weeks, compound, accrued: 0, status: "active", openedWeek: S.week, createdAt: nowIso() });
    this.save();
  }
  async breakDeposit(id) { // 중도 해지: 원금만 돌려받음
    const d = this.db.deposits.find((x) => x.id === id); if (!d || d.status !== "active") return;
    d.status = "broken";
    this.push([{ classId: d.classId, studentId: d.studentId, account: "wallet", amount: d.principal, kind: "중도 해지", memo: `이자 ${d.accrued}냥 포기` }]);
    this.save();
  }
  async moveSavings(sid, amount, dir) { // dir: in(지갑→저축) | out(저축→지갑)
    const st = this.stu(sid);
    const sav = this.db.tx.filter((t) => t.studentId === sid && t.account === "savings").reduce((a, t) => a + t.amount, 0);
    if (dir === "in" && amount > this.wallet(sid)) throw new Error("지갑에 있는 것보다 많이 옮길 수 없어요.");
    if (dir === "out" && amount > sav) throw new Error("저축에 있는 것보다 많이 꺼낼 수 없어요.");
    const sgn = dir === "in" ? 1 : -1;
    this.push([{ classId: st.classId, studentId: sid, account: "wallet", amount: -sgn * amount, kind: dir === "in" ? "저축" : "저축 꺼내기", memo: "" },
      { classId: st.classId, studentId: sid, account: "savings", amount: sgn * amount, kind: dir === "in" ? "저축" : "저축 꺼내기", memo: "" }]);
    this.save();
  }
  async give(sid, amount) {
    const st = this.stu(sid);
    if (amount > this.wallet(sid)) throw new Error("지갑에 있는 것보다 많이 옮길 수 없어요.");
    this.push([{ classId: st.classId, studentId: sid, account: "wallet", amount: -amount, kind: "나눔", memo: "학급 나눔 저금통" }, { classId: st.classId, studentId: null, account: "pot", amount, kind: "나눔", memo: `${st.number}번 나눔` }]);
    this.save();
  }
  async buy(sid, itemId) {
    const st = this.stu(sid), it = this.db.shop.find((x) => x.id === itemId);
    if (it.price > this.wallet(sid)) throw new Error("지갑에 돈이 모자라요.");
    this.push([{ classId: st.classId, studentId: sid, account: "wallet", amount: -it.price, kind: "소비", memo: `다산 가게: ${it.name}` }]);
    this.save();
  }
  async borrow(sid, amount, weeks) {
    const st = this.stu(sid), S = this.db.settings;
    if (this.grade(sid) < S.loanFrom) throw new Error(`대출은 ${S.loanFrom}학년부터예요.`);
    if (this.db.loans.some((l) => l.studentId === sid && l.status !== "repaid")) throw new Error("갚지 않은 대출이 있으면 더 빌릴 수 없어요.");
    if (amount > creditLimit(st.credit)) throw new Error(`지금 신용으로는 ${creditLimit(st.credit)}냥까지 빌릴 수 있어요.`);
    const rate = rates(S).loan;
    this.push([{ classId: st.classId, studentId: sid, account: "wallet", amount, kind: "대출", memo: `${weeks}주 대출 (주 ${rate}%)` }]);
    this.db.loans.push({ id: uid(), classId: st.classId, studentId: sid, principal: amount, owed: amount, rate, weeks, left: weeks, status: "active", openedWeek: S.week, createdAt: nowIso() });
    this.save();
  }
  async repay(loanId, amount) {
    const l = this.db.loans.find((x) => x.id === loanId);
    amount = Math.min(amount, l.owed);
    if (amount > this.wallet(l.studentId)) throw new Error("지갑에 돈이 모자라요.");
    l.owed -= amount;
    this.push([{ classId: l.classId, studentId: l.studentId, account: "wallet", amount: -amount, kind: "대출 상환", memo: l.owed ? `남은 빚 ${l.owed}냥` : "다 갚음" }]);
    if (l.owed === 0) { const was = l.status; l.status = "repaid"; const st = this.stu(l.studentId); if (was === "active") st.credit = Math.min(5, (st.credit || 3) + 1); }
    this.save();
  }

  // 주간 결산: 저축 이자, 예금 이자·만기, 대출 이자·연체를 한 번에 처리
  async settle(classIds) {
    const S = this.db.settings, R = rates(S);
    S.week += 1;
    const out = { savings: 0, deposit: 0, matured: 0, loanInterest: 0, overdue: 0 };
    for (const cid of classIds) {
      this.db.students.filter((s) => s.classId === cid).forEach((st) => {
        const sav = this.db.tx.filter((t) => t.studentId === st.id && t.account === "savings").reduce((a, t) => a + t.amount, 0);
        const i = Math.floor((sav * R.savings) / 100);
        if (i > 0) { this.push([{ classId: cid, studentId: st.id, account: "savings", amount: i, kind: "이자", memo: `${S.week}주차 자유 저축 이자 (주 ${R.savings}%)` }]); out.savings += i; }
      });
      this.db.deposits.filter((d) => d.classId === cid && d.status === "active").forEach((d) => {
        const base = d.compound ? d.principal + d.accrued : d.principal;
        const i = Math.floor((base * d.rate) / 100); d.accrued += i; d.left -= 1; out.deposit += i;
        if (d.left <= 0) {
          d.status = "done";
          this.push([{ classId: cid, studentId: d.studentId, account: "wallet", amount: d.principal + d.accrued, kind: "예금 만기", memo: `원금 ${d.principal} + 이자 ${d.accrued} (${d.compound ? "복리" : "단리"})` }]);
          out.matured += 1;
        }
      });
      this.db.loans.filter((l) => l.classId === cid && l.status !== "repaid").forEach((l) => {
        const i = Math.ceil((l.owed * l.rate) / 100); l.owed += i; l.left -= 1; out.loanInterest += i;
        if (l.left < 0 && l.status === "active") { l.status = "overdue"; const st = this.stu(l.studentId); st.credit = Math.max(1, (st.credit || 3) - 1); out.overdue += 1; }
      });
    }
    this.db.settleLog.push({ week: S.week, at: nowIso(), classIds, ...out });
    this.save();
    return out;
  }

  async schoolSummary() {
    const sum = (f) => this.db.tx.filter(f).reduce((a, t) => a + t.amount, 0);
    return this.db.classes.map((c) => ({
      cls: c,
      n: this.db.students.filter((s) => s.classId === c.id).length,
      issued: sum((t) => t.classId === c.id && ["월급", "수당", "상여", "예금 만기", "이자"].includes(t.kind) && t.amount > 0 && t.account !== "tax"),
      wallet: sum((t) => t.classId === c.id && t.account === "wallet"),
      savings: sum((t) => t.classId === c.id && t.account === "savings"),
      deposits: this.db.deposits.filter((d) => d.classId === c.id && d.status === "active").reduce((a, d) => a + d.principal, 0),
      loans: this.db.loans.filter((l) => l.classId === c.id && l.status !== "repaid").reduce((a, l) => a + l.owed, 0),
      tax: sum((t) => t.classId === c.id && t.account === "tax"),
      pot: sum((t) => t.classId === c.id && t.account === "pot"),
    }));
  }
  async settleLog() { return this.db.settleLog; }
}

/* ===================== Supabase ===================== */
// 교사: Supabase 이메일 로그인 + RLS
// 학생: 이메일 없이 학급코드·번호·PIN → 보안 함수(rpc)로만 읽고 씀
class SupaStore {
  constructor(sb) {
    this.mode = "supabase"; this.sb = sb;
    let s = null; try { s = JSON.parse(sessionStorage.getItem("gyeongse-s")); } catch {}
    this.session = s;
  }
  setSession(s) { this.session = s; try { sessionStorage.setItem("gyeongse-s", JSON.stringify(s)); } catch {} }
  get cred() { const s = this.session; return { p_code: s.code, p_number: s.number, p_pin: s.pin }; }
  isStudent() { return this.session?.role === "student"; }
  ok({ data, error }) { if (error) throw new Error(error.message); return data; }

  async teacherLogin(email, password) {
    this.ok(await this.sb.auth.signInWithPassword({ email, password }));
    const cls = await this.myClasses();
    this.setSession({ role: "teacher", classId: cls[0]?.id || null, name: email });
    return this.session;
  }
  async teacherSignUp(email, password) {
    const r = this.ok(await this.sb.auth.signUp({ email, password }));
    if (!r.session) throw new Error("가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인하세요.");
    this.setSession({ role: "teacher", classId: null, name: email });
    return this.session;
  }
  async studentLogin(code, number, pin) {
    const rows = this.ok(await this.sb.rpc("s_login", { p_code: code.trim(), p_number: Number(number), p_pin: String(pin) }));
    const me = rows?.[0];
    if (!me) throw new Error("학급 코드, 번호, 비밀번호를 확인하세요.");
    this.setSession({ role: "student", classId: me.class_id, studentId: me.student_id, name: `${me.number}번 ${me.nickname}`, code: code.trim(), number: Number(number), pin: String(pin) });
    return this.session;
  }
  async logout() { if (!this.isStudent()) await this.sb.auth.signOut(); this.setSession(null); }

  map(r, m) { const o = {}; for (const [k, v] of Object.entries(m)) o[k] = r[v]; return o; }
  cls(r) { return this.map(r, { id: "id", grade: "grade", classNo: "class_no", code: "code", name: "name", potGoal: "pot_goal", potGoalName: "pot_goal_name" }); }
  stu(r) { return this.map(r, { id: "id", classId: "class_id", number: "number", nickname: "nickname", job: "job", salary: "salary", credit: "credit" }); }
  que(r) { return this.map(r, { id: "id", classId: "class_id", studentId: "student_id", text: "text", qtype: "qtype", stage: "stage", step: "step", picked: "picked", createdAt: "created_at" }); }
  pra(r) { return this.map(r, { id: "id", classId: "class_id", studentId: "student_id", value: "value", place: "place", text: "text", createdAt: "created_at" }); }
  rat(r) { return this.map(r, { classId: "class_id", studentId: "student_id", value: "value", level: "level" }); }
  trx(r) { return this.map(r, { id: "id", classId: "class_id", studentId: "student_id", account: "account", amount: "amount", kind: "kind", memo: "memo", createdAt: "created_at" }); }
  unit(r) { return { id: r.id, grade: r.grade, stage: r.stage, title: r.title, status: r.status, author: r.author, ...(r.body || {}) }; }

  async myClasses() {
    if (this.isStudent()) return [this.cls(this.ok(await this.sb.rpc("s_class", this.cred))[0])];
    return this.ok(await this.sb.from("classes").select("*").order("grade")).map((r) => this.cls(r));
  }
  async createClass({ grade, classNo, code, count }) {
    const c = this.ok(await this.sb.rpc("t_create_class", { p_grade: grade, p_class_no: classNo, p_code: code, p_count: count }));
    return c; // [{number, pin}] 인쇄용
  }
  async getClass(id) { return (await this.myClasses()).find((c) => c.id === id); }
  async updateClass(id, p) { this.ok(await this.sb.from("classes").update({ pot_goal: p.potGoal, pot_goal_name: p.potGoalName }).eq("id", id)); }
  async students(classId) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_students", this.cred)).map((r) => this.stu(r));
    return this.ok(await this.sb.from("students").select("id,class_id,number,nickname,job,salary,credit").eq("class_id", classId).order("number")).map((r) => this.stu(r));
  }
  async updateStudent(id, p) { this.ok(await this.sb.from("students").update({ job: p.job, salary: p.salary, nickname: p.nickname }).eq("id", id)); }

  async questions(classId) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_questions", this.cred)).map((r) => this.que(r));
    return this.ok(await this.sb.from("questions").select("*").eq("class_id", classId).order("created_at", { ascending: false })).map((r) => this.que(r));
  }
  async addQuestion(q) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_add_question", { ...this.cred, p_text: q.text, p_qtype: q.qtype, p_stage: q.stage, p_step: q.step }));
    return this.ok(await this.sb.from("questions").insert({ class_id: q.classId, student_id: q.studentId || null, text: q.text, qtype: q.qtype, stage: q.stage, step: q.step }));
  }
  async updateQuestion(id, p) { const m = {}; if ("picked" in p) m.picked = p.picked; if ("qtype" in p) m.qtype = p.qtype; this.ok(await this.sb.from("questions").update(m).eq("id", id)); }
  async deleteQuestion(id) { this.ok(await this.sb.from("questions").delete().eq("id", id)); }

  async practices(classId) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_practices", this.cred)).map((r) => this.pra(r));
    return this.ok(await this.sb.from("practices").select("*").eq("class_id", classId).order("created_at", { ascending: false })).map((r) => this.pra(r));
  }
  async addPractice(p) { return this.ok(await this.sb.rpc("s_add_practice", { ...this.cred, p_value: p.value, p_place: p.place, p_text: p.text })); }

  async ratings(classId) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_ratings", this.cred)).map((r) => this.rat(r));
    return this.ok(await this.sb.from("ratings").select("*").eq("class_id", classId)).map((r) => this.rat(r));
  }
  async setRating(classId, studentId, value, level) { this.ok(await this.sb.from("ratings").upsert({ class_id: classId, student_id: studentId, value, level }, { onConflict: "student_id,value" })); }

  async tx(classId) {
    if (this.isStudent()) return this.ok(await this.sb.rpc("s_tx", this.cred)).map((r) => this.trx(r));
    return this.ok(await this.sb.from("tx").select("*").eq("class_id", classId).order("created_at", { ascending: false })).map((r) => this.trx(r));
  }
  async addTx(rows) {
    if (this.isStudent()) {
      // 학생은 저축·나눔 이동만 가능(서버 함수가 잔액 확인)
      const out = rows.find((r) => r.amount < 0);
      return this.ok(await this.sb.rpc("s_transfer", { ...this.cred, p_kind: out.kind, p_amount: -out.amount }));
    }
    this.ok(await this.sb.from("tx").insert(rows.map((r) => ({ class_id: r.classId, student_id: r.studentId, account: r.account, amount: r.amount, kind: r.kind, memo: r.memo }))));
  }

  async units() { return this.ok(await this.sb.from("units").select("*").order("grade")).map((r) => this.unit(r)); }
  async saveUnit(u) {
    const { id, grade, stage, title, status, author, ...body } = u;
    this.ok(await this.sb.from("units").upsert({ id, grade, stage, title, status, author, body }));
  }

  /* ----- 학교 화폐(다산 은행) ----- */
  sett(r) { return { bankName: r.bank_name, baseRate: r.base_rate, incomeTax: r.income_tax, depositWeeks: r.deposit_weeks, compoundFrom: r.compound_from, loanFrom: r.loan_from, week: r.week }; }
  dep(r) { return this.map(r, { id: "id", classId: "class_id", studentId: "student_id", principal: "principal", rate: "rate", weeks: "weeks", left: "left_weeks", compound: "compound", accrued: "accrued", status: "status", openedWeek: "opened_week", createdAt: "created_at" }); }
  loan(r) { return this.map(r, { id: "id", classId: "class_id", studentId: "student_id", principal: "principal", owed: "owed", rate: "rate", weeks: "weeks", left: "left_weeks", status: "status", openedWeek: "opened_week", createdAt: "created_at" }); }
  item(r) { return { id: r.id, name: r.name, price: r.price, history: r.history || [] }; }
  async settings() { const r = this.isStudent() ? this.ok(await this.sb.rpc("s_settings", this.cred))[0] : this.ok(await this.sb.from("school_settings").select("*").eq("id", 1).single()); return this.sett(r); }
  async rateLog() { return this.ok(await this.sb.from("rate_log").select("week,rate").order("week")); }
  async saveSettings(p) { this.ok(await this.sb.rpc("t_save_settings", { p_base_rate: Number(p.baseRate), p_income_tax: Number(p.incomeTax), p_compound_from: Number(p.compoundFrom), p_loan_from: Number(p.loanFrom) })); }
  async shop() { return (this.isStudent() ? this.ok(await this.sb.rpc("s_shop", this.cred)) : this.ok(await this.sb.from("shop_items").select("*").order("name"))).map((r) => this.item(r)); }
  async saveItem(it) { this.ok(await this.sb.rpc("t_save_item", { p_id: it.id || null, p_name: it.name, p_price: Number(it.price) })); }
  async deleteItem(id) { this.ok(await this.sb.from("shop_items").delete().eq("id", id)); }
  async deposits(classId) { return (this.isStudent() ? this.ok(await this.sb.rpc("s_deposits", this.cred)) : this.ok(await this.sb.from("deposits").select("*").eq("class_id", classId))).map((r) => this.dep(r)); }
  async loans(classId) { return (this.isStudent() ? this.ok(await this.sb.rpc("s_loans", this.cred)) : this.ok(await this.sb.from("loans").select("*").eq("class_id", classId))).map((r) => this.loan(r)); }
  async pay({ classId, studentIds, amount, kind, memo, taxed }) { this.ok(await this.sb.rpc("t_pay", { p_class: classId, p_students: studentIds, p_amount: amount, p_kind: kind, p_memo: memo || "", p_taxed: !!taxed })); }
  async openDeposit(sid, amount, weeks, compound) { this.ok(await this.sb.rpc("s_open_deposit", { ...this.cred, p_amount: amount, p_weeks: weeks, p_compound: !!compound })); }
  async breakDeposit(id) { this.ok(await this.sb.rpc("s_break_deposit", { ...this.cred, p_id: id })); }
  async moveSavings(sid, amount, dir) { this.ok(await this.sb.rpc("s_move_savings", { ...this.cred, p_amount: amount, p_dir: dir })); }
  async give(sid, amount) { this.ok(await this.sb.rpc("s_transfer", { ...this.cred, p_kind: "나눔", p_amount: amount })); }
  async buy(sid, itemId) { this.ok(await this.sb.rpc("s_buy", { ...this.cred, p_item: itemId })); }
  async borrow(sid, amount, weeks) { this.ok(await this.sb.rpc("s_borrow", { ...this.cred, p_amount: amount, p_weeks: weeks })); }
  async repay(loanId, amount) { this.ok(await this.sb.rpc("s_repay", { ...this.cred, p_id: loanId, p_amount: amount })); }
  async settle(classIds) { return this.ok(await this.sb.rpc("t_settle", { p_classes: classIds }))?.[0] || {}; }
  async schoolSummary() {
    const rows = this.ok(await this.sb.rpc("t_school_summary"));
    return rows.map((r) => ({ cls: this.cls(r), n: r.n, issued: r.issued, wallet: r.wallet, savings: r.savings, deposits: r.deposits, loans: r.loans, tax: r.tax, pot: r.pot }));
  }
  async settleLog() { return this.ok(await this.sb.from("settle_log").select("*").order("week")); }
}

export async function makeStore() {
  const forceDemo = /[?&]demo\b/.test(location.search);
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY && !forceDemo) {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    return new SupaStore(createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY));
  }
  return new DemoStore();
}
