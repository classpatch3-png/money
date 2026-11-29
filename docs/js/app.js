import { makeStore } from "./store.js";
import { CONFIG } from "./config.js";
import { STAGES, stageOfMonth, stageBy, STEPS, QTYPES, VALUES, LEVELS, K_QUESTIONS, bandOf, OBSERVE, CURRENCY, CONCEPTS, CONCEPT_AREAS, SOURCES } from "./domain.js";
import { rates, depositPreview, priceIndex, creditLimit } from "./economy.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("ko-KR");
const day = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`; };
const SEAL = `<span class="seal" aria-label="경세제민"><span>濟</span><span>經</span><span>民</span><span>世</span></span>`;

let store, S = { stage: stageOfMonth(new Date().getMonth() + 1) };
const NOW_STAGE = S.stage;

function ask(msg) {
  return new Promise((res) => {
    const w = document.createElement("div"); w.className = "ask";
    w.innerHTML = `<div class="ask-box" role="dialog" aria-modal="true"><p>${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn line" style="flex:0" data-a="0">취소</button><button class="btn" style="flex:0" data-a="1">확인</button></div></div>`;
    w.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b && e.target !== w) return; w.remove(); res(b?.dataset.a === "1"); });
    document.body.appendChild(w); w.querySelector("[data-a='1']").focus();
  });
}
function toast(msg) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

/* ============ 공통 틀 ============ */
const TEACHER_NAV = [
  ["today", "一", "이번 단계 한눈에"],
  ["board", "二", "질문 보드"],
  ["growth", "三", "정·약·용 실천·성장"],
  ["bank", "四", "학급 화폐 장부"],
  ["school", "五", "다산 은행(학교)"],
  ["units", "六", "단원 설계 지도"],
  ["kit", "七", "수업 도구함"],
  ["concepts", "八", "경제 개념 카드"],
];
const STUDENT_NAV = [
  ["note", "一", "질문 노트"],
  ["board", "二", "우리 반 질문 보드"],
  ["practice", "三", "정·약·용 실천"],
  ["passbook", "四", "다산 은행"],
];

function shell(title, sub, body, { stages = true } = {}) {
  const ses = store.session;
  const nav = ses.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;
  const cur = location.hash.slice(2).split("/")[0];
  const cls = S.cls;
  return `
  <div class="app">
    <aside class="rail">
      <div class="brand">${SEAL}<div><b>경세제민 장부</b><small>${esc(CONFIG.SCHOOL_NAME)}</small></div></div>
      <div class="who"><small>${ses.role === "teacher" ? "교사" : "학생"} · ${esc(cls?.name || "")}</small><strong>${esc(ses.name)}</strong>
        ${ses.role === "teacher" && S.classes?.length > 1 ? `<select data-act="classsel" class="classsel" aria-label="학급 바꾸기">${S.classes.map((c) => `<option value="${c.id}" ${c.id === cls?.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : ""}</div>
      <nav><ul class="nav">${nav.map(([k, n, label]) => `<li><a href="#/${k}" class="${cur === k || (k === "units" && cur === "unit") ? "on" : ""}"><span class="k">${n}</span>${label}</a></li>`).join("")}</ul></nav>
      <div class="rail-foot">${store.mode === "demo" ? `시연 모드 · <button data-act="reset">예시 데이터 되돌리기</button><br>` : ""}<button data-act="logout">나가기</button></div>
    </aside>
    <main class="main">
      <div class="topbar">
        <h1>${esc(title)} <span class="sub">${esc(sub || "")}</span></h1>
        ${stages ? `<div class="stages" role="tablist">${STAGES.map((s) => `<button data-act="stage" data-k="${s.key}" class="${S.stage === s.key ? "on" : ""} ${NOW_STAGE === s.key ? "now" : ""}" title="${s.scope} · ${s.months.join("·")}월"><span class="h">${s.hanja}</span><span class="t">${s.scope}</span></button>`).join("")}</div>` : ""}
      </div>
      <div class="page">${body}</div>
    </main>
  </div>`;
}

function typeBar(qs) {
  const tot = qs.length || 1;
  return `<div class="typebar">${QTYPES.map((t) => { const n = qs.filter((q) => q.qtype === t.k).length; return n ? `<span class="t-${t.k}" style="width:${(n / tot) * 100}%" title="${t.k} ${n}"></span>` : ""; }).join("")}</div>
  <div class="legend">${QTYPES.map((t) => { const n = qs.filter((q) => q.qtype === t.k).length; return `<span><i class="t-${t.k}"></i>${t.k} <b class="num">${n}</b> (${Math.round((n / tot) * 100)}%)</span>`; }).join("")}</div>`;
}

/* ============ 들어가기 ============ */
function gate() {
  const demo = store.mode === "demo";
  document.getElementById("root").innerHTML = `
  <div class="gate">
    <div class="gate-top">${SEAL}<div><b>경세제민 장부</b><br><span>${esc(CONFIG.SCHOOL_NAME)} 경제(노동)·금융교육 연구학교 2027–2028</span></div></div>
    <div class="gate-body">
      <section class="gate-intro">
        <h1>질문으로 배우고,<br>바르게 벌고 아껴 쓰고<br><em>이롭게 쓰는</em><br>62학급의 장부</h1>
        <p>S·I·L·H·A·K 수업에서 나온 학생 질문, 정·약·용 실천 기록, 1인 1역 월급과 학급 나눔 저금통, 전학공 단원 설계안을 학교 한곳에 모읍니다.</p>
        <div class="steps6">${STEPS.map((s) => `<div><b>${s.k}</b><span>${s.ko}</span></div>`).join("")}</div>
      </section>
      <section>
        <h2>교사</h2>
        <form class="form" data-form="teacher" style="border:0;padding-top:0">
          ${demo ? `<div class="demo-note">시연 모드입니다.<br>예시 학급 <b>4학년 2반</b>(24명)의 자료로 바로 들어갑니다.</div>
          <button class="btn" type="submit">교사로 들어가기</button>` : `
          <div><label>이메일</label><input type="email" name="email" required autocomplete="username"></div>
          <div><label>비밀번호</label><input type="password" name="pw" required minlength="6" autocomplete="current-password"></div>
          <div class="row"><button class="btn" type="submit">로그인</button><button class="btn line" type="button" data-act="signup">처음 가입</button></div>`}
        </form>
      </section>
      <section>
        <h2>학생 (3~6학년)</h2>
        <form class="form" data-form="student" style="border:0;padding-top:0">
          <div><label>학급 코드</label><input type="text" name="code" required value="${demo ? "HJ4-2" : ""}" autocapitalize="characters"></div>
          <div class="row"><div><label>번호</label><input type="number" name="num" min="1" max="40" required value="${demo ? "7" : ""}"></div>
          <div><label>비밀번호 4자리</label><input type="password" name="pin" inputmode="numeric" maxlength="6" required value="${demo ? "0000" : ""}"></div></div>
          <button class="btn" type="submit">학생으로 들어가기</button>
          ${demo ? `<div class="note">시연: 학급 코드 HJ4-2, 번호 1~24, 비밀번호 0000</div>` : ""}
        </form>
      </section>
    </div>
    <div class="gate-foot"><span>이름 대신 번호와 별명만 기록합니다. 용돈 금액·가정 형편은 묻지 않습니다.</span><span>${demo ? "시연 모드 · 자료는 이 브라우저에만 저장" : "Supabase 연결됨"}</span></div>
  </div>`;
}

/* ============ 교사: 이번 단계 ============ */
async function vToday() {
  const st = stageBy(S.stage);
  const [qs, ps, rs, tx, units] = await Promise.all([store.questions(S.cls.id), store.practices(S.cls.id), store.ratings(S.cls.id), store.tx(S.cls.id), store.units()]);
  const sq = qs.filter((q) => q.stage === S.stage);
  const pot = tx.filter((t) => t.account === "tax").reduce((a, t) => a + t.amount, 0);
  const unit = units.find((u) => u.grade === S.cls.grade && u.stage === S.stage);
  const picked = sq.filter((q) => q.picked);
  const fruit = rs.filter((r) => r.level === 3).length;
  return shell(`${st.hanja} ${st.theme}`, `${st.scope} · ${st.months.join("·")}월 · 핵심 가치 ${st.value}`, `
    <p class="lede">이번 단계 중심 질문은 <b>“${esc(st.q)}”</b> 입니다.<br>우리 반 단원은 <a href="#/unit/${unit?.id}">${esc(unit?.title || "-")}</a>.</p>
    <div class="figures">
      <div class="fig"><div class="l">이번 단계 학생 질문</div><div class="v num">${sq.length}<small>개</small></div><div class="d">탐구 질문으로 고른 것 ${picked.length}개</div></div>
      <div class="fig"><div class="l">정·약·용 실천 기록(전체)</div><div class="v num">${ps.length}<small>건</small></div><div class="d">최근 7일 ${ps.filter((p) => Date.now() - new Date(p.createdAt) < 7 * 864e5).length}건</div></div>
      <div class="fig"><div class="l">학급 공공재 기금(세금)</div><div class="v num">${fmt(pot)}<small>${CURRENCY}</small></div><div class="d">목표 ${fmt(S.cls.potGoal)}${CURRENCY} · ${Math.min(100, Math.round((pot / (S.cls.potGoal || 1)) * 100))}%</div></div>
      <div class="fig"><div class="l">열매 수준 평가</div><div class="v num">${fruit}<small>칸</small></div><div class="d">${rs.length}칸 중 (학생 × 정·약·용)</div></div>
    </div>
    <div class="cols" style="margin-top:30px">
      <div class="sec">
        <div class="sec-h"><h2>질문의 결 — 사실·해석·가치·실천</h2><span class="aside">${st.hanja} 단계 ${sq.length}개</span></div>
        ${typeBar(sq)}
        <p class="note">가치·실천 질문이 늘어나는지가 질적 검증 지표입니다(연구과제 3).</p>
        <table class="ledger" style="margin-top:14px"><thead><tr><th style="width:56px">유형</th><th>탐구 질문으로 고른 질문</th><th style="width:46px" class="r">번호</th></tr></thead>
        <tbody>${picked.length ? picked.map((q) => `<tr><td>${q.qtype}</td><td>${esc(q.text)}</td><td class="r num">${numOf(q.studentId)}</td></tr>`).join("") : `<tr><td colspan="3" class="empty">질문 보드에서 탐구 질문을 골라 주세요.</td></tr>`}</tbody></table>
      </div>
      <div class="sec">
        <div class="sec-h"><h2>최근 실천 기록</h2><a class="aside" href="#/growth">전체 보기</a></div>
        <table class="ledger"><tbody>${ps.slice(0, 7).map((p) => `<tr><td style="width:40px"><span class="stamp" style="width:26px;height:26px;font-size:12px">${p.value}</span></td><td>${esc(p.text)}<div class="note" style="margin:2px 0 0">${numOf(p.studentId)}번 · ${p.place} · ${day(p.createdAt)}</div></td></tr>`).join("")}</tbody></table>
      </div>
    </div>`);
}
function numOf(id) { return S.students?.find((s) => s.id === id)?.number ?? "–"; }

/* ============ 질문 보드 ============ */
async function vBoard() {
  const teacher = store.session.role === "teacher";
  const st = stageBy(S.stage);
  const qs = (await store.questions(S.cls.id)).filter((q) => q.stage === S.stage);
  const me = store.session.studentId;
  return shell("질문 보드", `${st.hanja} ${st.scope} 단계 · ${S.cls.name}`, `
    <p class="lede">${teacher ? "학생이 쓴 질문이 네 갈래로 모입니다.<br>마우스를 올려 <b>탐구 질문으로 고르기</b>를 누르면 빨간 도장이 찍히고, 유형이 잘못 분류됐으면 옮길 수 있습니다." : "친구들의 질문입니다. 이름 대신 번호만 보입니다.<br>빨간 도장은 선생님이 탐구 질문으로 고른 것이에요."}</p>
    ${typeBar(qs)}
    <div class="board" style="margin-top:18px">${QTYPES.map((t) => {
      const col = qs.filter((q) => q.qtype === t.k);
      return `<div class="col"><div class="col-h"><b>${t.k} 질문</b><span class="num">${col.length}</span><p>${t.hint}</p></div>
      ${col.map((q) => `<div class="q ${q.picked ? "picked" : ""}">
        <div>${esc(q.text)}</div>
        <div class="meta"><span class="steptag">${q.step}</span><span>${numOf(q.studentId)}번${q.studentId === me ? " (나)" : ""}</span><span>${day(q.createdAt)}</span>${q.picked ? `<span class="stamp pick" title="탐구 질문">選</span>` : ""}</div>
        ${teacher ? `<div class="acts"><button class="chip" data-act="pick" data-id="${q.id}" data-v="${q.picked ? 0 : 1}">${q.picked ? "고르기 취소" : "탐구 질문으로 고르기"}</button>
          <select class="chip" data-act="retype" data-id="${q.id}">${QTYPES.map((x) => `<option ${x.k === q.qtype ? "selected" : ""}>${x.k}</option>`).join("")}</select></div>` : ""}
      </div>`).join("") || `<div class="empty" style="padding:14px 12px;border:0">아직 없어요</div>`}
      </div>`;
    }).join("")}</div>
    ${teacher ? `<div class="sec" style="margin-top:30px"><div class="sec-h"><h2>교사가 질문 대신 적기 (1~2학년, 발표로 나온 질문)</h2></div>${qForm(true)}</div>` : ""}`);
}

function qForm(teacher) {
  return `<form class="form" data-form="question">
    <div><label>질문</label><textarea name="text" required maxlength="200" placeholder="예) 학교 예산이 100만 원뿐이면 무엇부터 고쳐야 공정할까?"></textarea></div>
    <div><label>어떤 질문인가요?</label><div class="seg">${QTYPES.map((t, i) => `<label><input type="radio" name="qtype" value="${t.k}" ${i === 0 ? "checked" : ""}>${t.k}<small>${t.hint.split("—")[0]}</small></label>`).join("")}</div></div>
    <div class="row">
      <div><label>수업 단계</label><select name="step">${STEPS.map((s) => `<option value="${s.k}" ${s.k === "I" ? "selected" : ""}>${s.k} ${s.ko}</option>`).join("")}</select></div>
      ${teacher ? `<div><label>학생 번호(선택)</label><select name="sid"><option value="">학급 전체</option>${S.students.map((s) => `<option value="${s.id}">${s.number}번</option>`).join("")}</select></div>` : ""}
      <div style="flex:0"><button class="btn" type="submit">보드에 올리기</button></div>
    </div>
  </form>`;
}

/* ============ 학생: 내 질문 노트 ============ */
async function vNote() {
  const st = stageBy(S.stage);
  const mine = (await store.questions(S.cls.id)).filter((q) => q.studentId === store.session.studentId);
  const band = bandOf(S.cls.grade);
  return shell("내 질문 노트", `${st.hanja} ${st.theme}`, `
    <p class="lede">이번 단계의 큰 질문: <b>“${esc(st.q)}”</b><br>궁금한 것을 적고, 어떤 질문인지 골라 보세요.</p>
    <div class="cols">
      <div>
        <div class="sec"><div class="sec-h"><h2>새 질문 쓰기</h2></div>${qForm(false)}
        <div class="hint" style="margin-top:12px">가치 질문은 “공정할까?”, “옳을까?”처럼 생각을 판단하는 질문이에요.<br>실천 질문은 “우리는 무엇을 할 수 있을까?”처럼 행동으로 이어져요.</div></div>
        <div class="sec"><div class="sec-h"><h2>내가 쓴 질문</h2><span class="aside num">${mine.length}개</span></div>
        <table class="ledger"><thead><tr><th style="width:52px">날짜</th><th style="width:30px">단계</th><th>질문</th><th style="width:50px">유형</th></tr></thead><tbody>
        ${mine.map((q) => `<tr class="${q.picked ? "sel" : ""}"><td class="num">${day(q.createdAt)}</td><td style="font-family:var(--seal);font-weight:900">${stageBy(q.stage).hanja}</td><td>${esc(q.text)}${q.picked ? ` <span class="stamp" style="width:22px;height:22px;font-size:10px;display:inline-flex;vertical-align:middle">選</span>` : ""}</td><td>${q.qtype}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">첫 질문을 적어 보세요.</td></tr>`}
        </tbody></table></div>
      </div>
      <div class="sec">
        <div class="sec-h"><h2>나누기(K) — 스스로 물어보기</h2><span class="aside">${band}학년</span></div>
        <table class="ledger"><tbody>${VALUES.map((v, i) => `<tr><td style="width:44px"><span class="stamp">${v.k}</span></td><td><b>${v.ko}</b><br>${esc(K_QUESTIONS[band][i])}</td></tr>`).join("")}</tbody></table>
        <p class="note">여기에 대한 답은 ‘정·약·용 실천’에 적어요.</p>
      </div>
    </div>`);
}

/* ============ 정·약·용 ============ */
async function vGrowth(tab = S.gtab || "rate") {
  S.gtab = tab;
  const [ps, rs] = await Promise.all([store.practices(S.cls.id), store.ratings(S.cls.id)]);
  const lvl = (sid, v) => rs.find((r) => r.studentId === sid && r.value === v)?.level || 0;
  const dist = VALUES.map((v) => [1, 2, 3].map((l) => rs.filter((r) => r.value === v.k && r.level === l).length));
  const n = S.students.length || 1;
  const body = tab === "rate" ? `
    <div class="cols stack-md">
      <div class="sec"><div class="sec-h"><h2>학생별 성장 수준</h2><span class="aside">칸을 눌러 바꾸면 바로 저장</span></div>
        <table class="ledger"><thead><tr><th style="width:96px">번호</th>${VALUES.map((v) => `<th>${v.k} ${v.ko}</th>`).join("")}<th style="width:50px" class="r">실천</th></tr></thead><tbody>
        ${S.students.map((s) => `<tr><td class="num" style="white-space:nowrap">${s.number} <span class="note">${esc(s.nickname)}</span></td>${VALUES.map((v) => `<td><div class="lv">${LEVELS.map((L, i) => `<button class="${lvl(s.id, v.k) === i + 1 ? "on l" + (i + 1) : ""}" data-act="rate" data-s="${s.id}" data-v="${v.k}" data-l="${i + 1}">${L}</button>`).join("")}</div></td>`).join("")}<td class="r num">${ps.filter((p) => p.studentId === s.id).length}</td></tr>`).join("")}
        </tbody></table></div>
      <div>
        <div class="sec"><div class="sec-h"><h2>가치별 분포</h2><span class="aside">합산하지 않음</span></div>
        ${VALUES.map((v, i) => `<div style="margin:14px 0 4px"><b>${v.k} ${v.ko}</b> <span class="note">${v.comp}</span></div>
          <div class="dist">${LEVELS.map((L, l) => `<span>${L}</span><div class="bar ${l === 2 ? "l3" : ""}"><span style="width:${(dist[i][l] / n) * 100}%"></span></div><span class="num r">${dist[i][l]}</span>`).join("")}</div>`).join("")}
        <p class="note">씨앗·새싹·열매는 점수가 아니라 다음 수준으로 가기 위한 피드백입니다.<br>세 가치를 더해 한 점수로 만들지 않습니다.</p></div>
        <div class="sec"><div class="sec-h"><h2>성장 평가 기준</h2></div>
        <table class="ledger"><thead><tr><th></th>${LEVELS.map((L) => `<th>${L}</th>`).join("")}</tr></thead><tbody>${VALUES.map((v) => `<tr><td><b>${v.k}</b></td>${v.lv.map((t) => `<td style="font-size:13px">${t}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      </div>
    </div>` : `
    <div class="sec"><div class="sec-h"><h2>실천 기록 전체</h2><span class="aside num">${ps.length}건</span></div>
    <table class="ledger"><thead><tr><th style="width:56px">날짜</th><th style="width:52px">번호</th><th style="width:44px">가치</th><th style="width:54px">장소</th><th>실천 내용</th></tr></thead><tbody>
    ${ps.map((p) => `<tr><td class="num">${day(p.createdAt)}</td><td class="num">${numOf(p.studentId)}</td><td><span class="stamp" style="width:24px;height:24px;font-size:11px">${p.value}</span></td><td>${p.place}</td><td>${esc(p.text)}</td></tr>`).join("")}
    </tbody></table></div>`;
  return shell("정·약·용 실천·성장", `${S.cls.name} · 학기말 평가`, `
    <div class="tabs"><button data-act="gtab" data-t="rate" class="${tab === "rate" ? "on" : ""}">성장 평가(씨앗·새싹·열매)</button><button data-act="gtab" data-t="log" class="${tab === "log" ? "on" : ""}">실천 기록장</button></div>${body}`, { stages: false });
}

async function vPractice() {
  const sid = store.session.studentId;
  const [ps, rs] = await Promise.all([store.practices(S.cls.id), store.ratings(S.cls.id)]);
  const mine = ps.filter((p) => p.studentId === sid);
  const lv = (v) => rs.find((r) => r.studentId === sid && r.value === v)?.level || 0;
  return shell("정·약·용 실천", "바르게 벌고 · 아껴 쓰고 · 이롭게 쓰기", `
    <div class="passbook" style="margin-bottom:24px">${VALUES.map((v) => `<div><div class="l">${v.k} ${v.ko}</div><div class="v" style="font-family:var(--sans);font-weight:700;font-size:26px">${lv(v.k) ? LEVELS[lv(v.k) - 1] : "–"}</div><div class="note" style="margin:2px 0 0">${lv(v.k) ? esc(v.lv[lv(v.k) - 1]) : "선생님 평가 전"}</div></div>`).join("")}</div>
    <div class="cols">
      <div class="sec"><div class="sec-h"><h2>오늘의 실천 적기</h2></div>
        <form class="form" data-form="practice">
          <div><label>어떤 가치인가요?</label><div class="seg">${VALUES.map((v, i) => `<label><input type="radio" name="value" value="${v.k}" ${i === 0 ? "checked" : ""}>${v.k} ${v.ko}</label>`).join("")}</div></div>
          <div><label>어디에서?</label><div class="seg">${["학교", "가정", "마을"].map((p, i) => `<label><input type="radio" name="place" value="${p}" ${i === 0 ? "checked" : ""}>${p}</label>`).join("")}</div></div>
          <div><label>무엇을 했나요?</label><textarea name="text" required maxlength="200" placeholder="예) 용돈기입장에 이번 주 쓴 돈을 적었다. 간식을 두 번 참았다."></textarea></div>
          <div><button class="btn" type="submit">기록장에 적기</button></div>
        </form>
        <p class="note">용돈 금액이나 집안 사정은 적지 않아도 돼요.</p></div>
      <div class="sec"><div class="sec-h"><h2>나의 실천 기록장</h2><span class="aside num">${mine.length}건</span></div>
        <table class="ledger"><tbody>${mine.map((p) => `<tr><td style="width:40px"><span class="stamp" style="width:26px;height:26px;font-size:12px">${p.value}</span></td><td>${esc(p.text)}<div class="note" style="margin:2px 0 0">${p.place} · ${day(p.createdAt)}</div></td></tr>`).join("") || `<tr><td class="empty">아직 기록이 없어요.</td></tr>`}</tbody></table></div>
    </div>`, { stages: false });
}

/* ============ 학교 화폐: 공통 ============ */
const bal = (tx, sid, acc) => tx.filter((t) => t.studentId === sid && t.account === acc).reduce((a, t) => a + t.amount, 0);
const fund = (tx, acc) => tx.filter((t) => t.account === acc).reduce((a, t) => a + t.amount, 0);
const stars = (n) => `<span class="stars" title="신용 ${n}/5">${"●".repeat(n)}<i>${"○".repeat(5 - n)}</i></span>`;
const conceptTip = (k, label) => { const c = CONCEPTS.find((x) => x.k === k); return c ? `<span class="tip" tabindex="0"><b>${label || c.k}</b><span><b>${c.k}</b> — ${esc(c.say)}</span></span>` : ""; };
const open = (g, from) => g >= from;

async function bankData() {
  const [tx, settings, deps, loans] = await Promise.all([store.tx(S.cls.id), store.settings(), store.deposits(S.cls.id), store.loans(S.cls.id)]);
  return { tx, settings, deps, loans, R: rates(settings) };
}

/* ============ 교사: 학급 화폐 장부 ============ */
async function vBank() {
  const { tx, settings, deps, loans, R } = await bankData();
  const g = S.cls.grade;
  const taxFund = fund(tx, "tax"), pot = fund(tx, "pot");
  const pct = Math.min(100, Math.round((taxFund / (S.cls.potGoal || 1)) * 100));
  const depOf = (sid) => deps.filter((d) => d.studentId === sid && d.status === "active").reduce((a, d) => a + d.principal + d.accrued, 0);
  const debtOf = (sid) => loans.filter((l) => l.studentId === sid && l.status !== "repaid").reduce((a, l) => a + l.owed, 0);
  const payroll = S.students.reduce((a, s) => a + (Number(s.salary) || 0), 0);
  const kind = S.payKind || "월급";
  return shell("학급 화폐 장부", `${S.cls.name} · ${esc(settings.bankName)} ${settings.week}주차 · 단위 ${CURRENCY}`, `
    <p class="lede">교사가 화폐를 지급하면 소득세를 먼저 떼고(원천징수) 학생 지갑에 들어갑니다.<br>
    <b>줄 서기, 숙제처럼 기본으로 지킬 일은 화폐로 보상하지 않고</b>, 1인 1역과 공동 과제에만 지급합니다.</p>
    <div class="passbook four">
      <div><div class="l">학급 공공재 기금 ${conceptTip("세금", "뜻")}</div><div class="v">${fmt(taxFund)}<small>${CURRENCY}</small></div>
        <div class="goal"><div class="track"><span style="width:${pct}%"></span></div><div class="cap"><span>${esc(S.cls.potGoalName)}</span><span class="num">${pct}%</span></div></div></div>
      <div><div class="l">학급 나눔 저금통</div><div class="v">${fmt(pot)}<small>${CURRENCY}</small></div><div class="note">학생이 스스로 넣은 돈(用)</div></div>
      <div><div class="l">이번 주 금리 (주마다)</div><div class="rates"><span>자유 저축</span><b class="num">${R.savings}%</b><span>정기예금</span><b class="num">${R.deposit}%</b>${open(g, settings.loanFrom) ? `<span>대출</span><b class="num">${R.loan}%</b>` : ""}</div><div class="note">기준금리 ${settings.baseRate}% · 학교 은행이 정함</div></div>
      <div><div class="l">${settings.week}주차 결산</div><p class="note" style="margin:4px 0 10px">저축·예금 이자를 주고, 만기 예금을 돌려주고${open(g, settings.loanFrom) ? ", 대출 이자를 붙입니다" : "니다"}.</p><button class="btn" data-act="settle">우리 반 주간 결산</button></div>
    </div>

    <div class="cols" style="margin-top:28px">
      <div class="sec"><div class="sec-h"><h2>화폐 지급</h2><span class="aside">소득세 ${settings.incomeTax}% 원천징수</span></div>
        <form class="form" data-form="pay">
          <div><label>무엇으로 주나요?</label><div class="seg">
            ${[["월급", "1인 1역, 역할별 금액"], ["수당", "공동 과제·프로젝트"], ["조정", "잘못 준 돈 바로잡기, 세금 없음"]].map(([k, d]) => `<label><input type="radio" name="kind" value="${k}" ${kind === k ? "checked" : ""} data-act="paykind">${k}<small>${d}</small></label>`).join("")}</div></div>
          <div class="row">
            <div><label>1인당 금액 (${CURRENCY})</label><input type="number" name="amount" min="1" class="num" ${kind === "월급" ? `disabled placeholder="역할별 월급 (합계 ${fmt(payroll)})"` : `required value="${kind === "수당" ? 200 : 50}"`}></div>
            <div><label>사유</label><input type="text" name="memo" maxlength="40" value="${kind === "월급" ? `${settings.week}주차 월급` : kind === "수당" ? "학년 공동 과제 수당" : ""}"></div>
          </div>
          <div class="row"><div class="note" style="margin:0">아래 표에서 받을 학생을 고릅니다. 지금 <b class="num" id="paycount">${S.students.length}</b>명 선택.</div>
            <div style="flex:0"><button class="btn" type="submit">지급하기</button></div></div>
        </form>
      </div>
      <div class="sec"><div class="sec-h"><h2>최근 거래</h2><span class="aside num">${tx.length}건</span></div>
        <table class="ledger"><thead><tr><th style="width:48px">날짜</th><th style="width:44px">번호</th><th>내용</th><th class="r" style="width:60px">금액</th></tr></thead><tbody>
        ${tx.slice(0, 14).map((t) => `<tr><td class="num">${day(t.createdAt)}</td><td class="num">${t.studentId ? numOf(t.studentId) : t.account === "tax" ? "기금" : "학급"}</td><td>${t.kind} <span class="note">${esc(t.memo || "")}</span></td><td class="r num ${t.amount > 0 ? "plus" : "minus"}">${t.amount > 0 ? "+" : ""}${fmt(t.amount)}</td></tr>`).join("")}
        </tbody></table></div>
    </div>

    <div class="sec"><div class="sec-h"><h2>1인 1역과 통장</h2><span class="aside">번호순 · 잔액 순위는 만들지 않음</span></div>
      <table class="ledger" data-paytable><thead><tr><th style="width:34px"><input type="checkbox" data-act="checkall" checked aria-label="모두 선택"></th><th style="width:44px">번호</th><th>역할</th><th class="r" style="width:64px">월급</th>
        <th class="r vline" style="width:70px">지갑</th><th class="r" style="width:70px">자유 저축</th><th class="r" style="width:70px">정기예금</th>${open(g, settings.loanFrom) ? `<th class="r" style="width:64px">빚</th><th style="width:84px">신용</th>` : ""}</tr></thead><tbody>
      ${S.students.map((s) => `<tr><td><input type="checkbox" name="pick" value="${s.id}" checked data-act="paypick" aria-label="${s.number}번"></td><td class="num">${s.number}</td>
        <td><input data-act="job" data-id="${s.id}" value="${esc(s.job || "")}" class="cellin"></td>
        <td class="r"><input class="num cellin r" data-act="salary" data-id="${s.id}" type="number" value="${s.salary || 0}" style="width:52px"></td>
        <td class="r num vline">${fmt(bal(tx, s.id, "wallet"))}</td><td class="r num">${fmt(bal(tx, s.id, "savings"))}</td><td class="r num">${fmt(depOf(s.id))}</td>
        ${open(g, settings.loanFrom) ? `<td class="r num ${debtOf(s.id) ? "minus" : ""}">${fmt(debtOf(s.id))}</td><td>${stars(s.credit || 3)}</td>` : ""}</tr>`).join("")}
      </tbody></table>
      ${open(g, settings.loanFrom) ? "" : `<p class="note">대출과 신용은 ${settings.loanFrom}학년부터, 복리 예금은 ${settings.compoundFrom}학년부터 열립니다.</p>`}
    </div>`, { stages: false });
}

/* ============ 교사: 다산 은행(학교) ============ */
async function vSchoolBank() {
  const [settings, sum, shop, rlog, slog] = await Promise.all([store.settings(), store.schoolSummary(), store.shop(), store.rateLog(), store.settleLog()]);
  const R = rates(settings);
  const tot = (k) => sum.reduce((a, r) => a + (r[k] || 0), 0);
  const money = tot("wallet") + tot("savings") + tot("deposits");
  const pidx = priceIndex(shop);
  return shell(`${settings.bankName} — 학교 은행`, `${settings.week}주차 · ${sum.length}개 학급 · 담당 교사용`, `
    <p class="lede">기준금리와 세율을 학교 은행이 정하면 모든 학급의 예금·대출 금리가 함께 바뀝니다.<br>학교 전체에 풀린 화폐(통화량)와 물가를 한눈에 봅니다.</p>
    <div class="figures five">
      <div class="fig"><div class="l">기준금리 ${conceptTip("기준금리", "뜻")}</div><div class="v num">${settings.baseRate}<small>%/주</small></div><div class="d">저축 ${R.savings} · 예금 ${R.deposit} · 대출 ${R.loan}</div></div>
      <div class="fig"><div class="l">소득세율</div><div class="v num">${settings.incomeTax}<small>%</small></div><div class="d">월급·수당에서 원천징수</div></div>
      <div class="fig"><div class="l">통화량 ${conceptTip("통화량", "뜻")}</div><div class="v num">${fmt(money)}<small>${CURRENCY}</small></div><div class="d">지갑+저축+예금</div></div>
      <div class="fig"><div class="l">빌려준 돈</div><div class="v num">${fmt(tot("loans"))}<small>${CURRENCY}</small></div><div class="d">이자 포함 남은 빚</div></div>
      <div class="fig"><div class="l">물가 지수 ${conceptTip("물가", "뜻")}</div><div class="v num">${pidx}</div><div class="d">1주차 = 100</div></div>
    </div>

    <div class="cols" style="margin-top:28px">
      <div class="sec"><div class="sec-h"><h2>기준금리 변화</h2><span class="aside">주마다 · %</span></div>
        <div class="fig-svg">${rateChart(rlog, settings.week)}</div>
        <p class="note">기준금리를 올리면 저축하는 학생이 늘고 빌리는 학생이 줄어드는지 함께 살펴봅니다(5~6학년 탐구 질문).</p></div>
      <div class="sec"><div class="sec-h"><h2>학교 은행 정하기</h2></div>
        <form class="form" data-form="settings">
          <div><label>기준금리 (%/주)</label><div class="stepper"><button type="button" class="btn line" data-act="ratestep" data-d="-1">−</button><input type="number" name="baseRate" min="0" max="10" value="${settings.baseRate}" class="num"><button type="button" class="btn line" data-act="ratestep" data-d="1">+</button></div></div>
          <div class="row"><div><label>소득세율 (%)</label><input type="number" name="incomeTax" min="0" max="30" value="${settings.incomeTax}" class="num"></div>
            <div><label>복리 예금 학년</label><input type="number" name="compoundFrom" min="1" max="6" value="${settings.compoundFrom}" class="num"></div>
            <div><label>대출·신용 학년</label><input type="number" name="loanFrom" min="1" max="6" value="${settings.loanFrom}" class="num"></div></div>
          <div class="row"><div style="flex:0"><button class="btn" type="submit">저장</button></div><div style="flex:0"><button class="btn line" type="button" data-act="settleall">학교 전체 주간 결산</button></div></div>
        </form></div>
    </div>

    <div class="sec"><div class="sec-h"><h2>학급별 장부</h2><span class="aside">${CURRENCY}</span></div>
      <table class="ledger"><thead><tr><th>학급</th><th class="r">학생</th><th class="r vline">지갑</th><th class="r">자유 저축</th><th class="r">정기예금</th><th class="r">남은 빚</th><th class="r vline">공공재 기금</th><th class="r">나눔 저금통</th></tr></thead><tbody>
      ${sum.map((r) => `<tr><td>${esc(r.cls.name)}</td><td class="r num">${r.n}</td><td class="r num vline">${fmt(r.wallet)}</td><td class="r num">${fmt(r.savings)}</td><td class="r num">${fmt(r.deposits)}</td><td class="r num">${fmt(r.loans)}</td><td class="r num vline">${fmt(r.tax)}</td><td class="r num">${fmt(r.pot)}</td></tr>`).join("")}
      <tr class="total"><td>학교 전체</td><td class="r num">${tot("n")}</td><td class="r num vline">${fmt(tot("wallet"))}</td><td class="r num">${fmt(tot("savings"))}</td><td class="r num">${fmt(tot("deposits"))}</td><td class="r num">${fmt(tot("loans"))}</td><td class="r num vline">${fmt(tot("tax"))}</td><td class="r num">${fmt(tot("pot"))}</td></tr>
      </tbody></table>
      ${slog.length ? `<p class="note">최근 결산: ${slog.slice(-1).map((l) => `${l.week}주차 — 저축 이자 ${l.savings}, 예금 이자 ${l.deposit}, 만기 ${l.matured}건, 대출 이자 ${l.loan_interest ?? l.loanInterest}, 연체 ${l.overdue}건`).join("")}</p>` : ""}</div>

    <div class="cols">
      <div class="sec"><div class="sec-h"><h2>다산 가게와 물가</h2><span class="aside">값을 바꾸면 물가 지수가 움직임</span></div>
        <table class="ledger"><thead><tr><th>물건</th><th class="r" style="width:70px">처음 값</th><th class="r" style="width:96px">지금 값</th><th class="r" style="width:70px">변화</th><th style="width:40px"></th></tr></thead><tbody>
        ${shop.map((i) => { const b = i.history[0]?.price || i.price, ch = Math.round(((i.price - b) / b) * 100); return `<tr><td><input class="cellin" data-act="itemname" data-id="${i.id}" value="${esc(i.name)}"></td><td class="r num">${b}</td><td class="r"><input class="num cellin r" type="number" min="1" data-act="itemprice" data-id="${i.id}" value="${i.price}" style="width:60px"></td><td class="r num ${ch > 0 ? "minus" : ch < 0 ? "plus" : ""}">${ch > 0 ? "+" : ""}${ch}%</td><td><button class="linkbtn" data-act="delitem" data-id="${i.id}">빼기</button></td></tr>`; }).join("")}
        </tbody></table>
        <form class="row" data-form="item" style="margin-top:10px"><div><input type="text" name="name" placeholder="새 물건 (예: 교실 반려식물 이름 짓기권)" required class="boxin"></div><div style="flex:0 0 90px"><input type="number" name="price" min="1" placeholder="값" required class="boxin num"></div><div style="flex:0"><button class="btn line" type="submit">더하기</button></div></form>
        <p class="note">물건은 권리·경험 위주로 두고, 먹을 것이나 학습에 필요한 물건은 팔지 않습니다.</p></div>
      <div class="sec"><div class="sec-h"><h2>여기서 배우는 경제 개념</h2><a class="aside" href="#/concepts">개념 카드 전체</a></div>
        <table class="ledger"><thead><tr><th>영역</th><th>개념 (열리는 학년)</th></tr></thead><tbody>
        ${CONCEPT_AREAS.map((a) => `<tr><td style="white-space:nowrap"><b>${a}</b></td><td>${CONCEPTS.filter((c) => c.area === a).map((c) => `${c.k} <span class="note">${c.from}~</span>`).join(" · ")}</td></tr>`).join("")}
        </tbody></table></div>
    </div>`, { stages: false });
}

function rateChart(log, week) {
  const W = 560, H = 170, P = { l: 30, r: 12, t: 14, b: 26 };
  const pts = [...log].sort((a, b) => a.week - b.week);
  const maxW = Math.max(week, ...pts.map((p) => p.week), 2), maxR = Math.max(4, ...pts.map((p) => p.rate) ) + 1;
  const x = (w) => P.l + ((w - 1) / (maxW - 1)) * (W - P.l - P.r), y = (r) => H - P.b - (r / maxR) * (H - P.t - P.b);
  let d = "", prev = null;
  pts.forEach((p) => { d += prev === null ? `M${x(p.week)},${y(p.rate)}` : `H${x(p.week)}V${y(p.rate)}`; prev = p; });
  d += `H${x(maxW)}`;
  const ticks = [];
  for (let r = 0; r <= maxR; r++) ticks.push(`<line x1="${P.l}" x2="${W - P.r}" y1="${y(r)}" y2="${y(r)}" stroke="#ebebe7"/><text x="${P.l - 8}" y="${y(r) + 4}" text-anchor="end" font-size="11" fill="#6d6d6a">${r}</text>`);
  const xt = []; for (let w = 1; w <= maxW; w += Math.max(1, Math.round(maxW / 8))) xt.push(`<text x="${x(w)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#6d6d6a">${w}주</text>`);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="기준금리 변화">${ticks.join("")}${xt.join("")}<path d="${d}" fill="none" stroke="#c8241b" stroke-width="2.5"/>${pts.map((p) => `<circle cx="${x(p.week)}" cy="${y(p.rate)}" r="3.5" fill="#c8241b"/>`).join("")}</svg>`;
}

/* ============ 학생: 다산 은행 ============ */
async function vDasan(tab = S.btab || "book") {
  S.btab = tab;
  const sid = store.session.studentId;
  const { tx, settings, deps, loans, R } = await bankData();
  const shop = await store.shop();
  const me = S.students.find((s) => s.id === sid) || {};
  const g = S.cls.grade, canLoan = open(g, settings.loanFrom), canComp = open(g, settings.compoundFrom);
  const wallet = bal(tx, sid, "wallet"), sav = bal(tx, sid, "savings");
  const myDeps = deps.filter((d) => d.studentId === sid), myLoans = loans.filter((l) => l.studentId === sid);
  const depSum = myDeps.filter((d) => d.status === "active").reduce((a, d) => a + d.principal + d.accrued, 0);
  const debt = myLoans.filter((l) => l.status !== "repaid").reduce((a, l) => a + l.owed, 0);
  const mine = tx.filter((t) => t.studentId === sid);
  const tabs = [["book", "통장"], ["deposit", "예금"], ["loan", "대출과 신용"], ["shop", "다산 가게"], ["concepts", "경제 개념"]];
  let body = "";
  if (tab === "book") body = `
    <div class="cols">
      <div class="sec"><div class="sec-h"><h2>돈 옮기기</h2></div>
        <form class="form" data-form="move">
          <div><label>어디로?</label><div class="seg">
            <label><input type="radio" name="kind" value="in" checked>約 자유 저축에 넣기<small>주 ${R.savings}% 이자</small></label>
            <label><input type="radio" name="kind" value="out">자유 저축에서 꺼내기<small>지갑으로</small></label>
            <label><input type="radio" name="kind" value="give">用 나눔 저금통<small>이롭게 쓰기</small></label></div></div>
          <div class="row"><div><label>얼마나? (${CURRENCY})</label><input type="number" name="amt" min="1" required class="num"></div><div style="flex:0"><button class="btn" type="submit">옮기기</button></div></div>
        </form>
        <div class="hint" style="margin-top:12px">${conceptTip("유동성")} 자유 저축은 언제든 꺼낼 수 있어서 금리가 낮고, 정기예금은 묶어 두는 대신 금리가 높아요.</div>
        ${g >= 5 ? `<div class="hint warn" style="margin-top:10px">${conceptTip("금융사기 예방")} 친구가 ‘두 배로 불려 줄게’ 하며 돈을 맡기라고 하면 선생님께 먼저 알려요.</div>` : ""}</div>
      <div class="sec"><div class="sec-h"><h2>통장 내역</h2><span class="aside">${conceptTip("원천징수")}</span></div>
        <table class="ledger"><thead><tr><th style="width:52px">날짜</th><th>내용</th><th class="r" style="width:64px">금액</th></tr></thead><tbody>
        ${mine.slice(0, 30).map((t) => `<tr><td class="num">${day(t.createdAt)}</td><td>${t.kind} <span class="note">${t.account === "savings" ? "자유 저축 · " : ""}${esc(t.memo || "")}</span></td><td class="r num ${t.amount > 0 ? "plus" : "minus"}">${t.amount > 0 ? "+" : ""}${fmt(t.amount)}</td></tr>`).join("") || `<tr><td colspan="3" class="empty">아직 내역이 없어요.</td></tr>`}
        </tbody></table></div>
    </div>`;
  if (tab === "deposit") {
    const amt = S.depAmt || Math.min(300, Math.max(wallet, 0)) || 300, wk = S.depWk || 4;
    body = `
    <div class="cols">
      <div class="sec"><div class="sec-h"><h2>정기예금 들기</h2><span class="aside">주 ${R.deposit}% · 가입할 때 금리로 고정</span></div>
        <form class="form" data-form="deposit">
          <div class="row"><div><label>맡길 돈 (${CURRENCY}) · 지갑 ${fmt(wallet)}</label><input type="number" name="amt" min="1" max="${Math.max(wallet, 1)}" value="${amt}" required class="num" data-live></div>
            <div><label>기간</label><select name="weeks" data-live>${settings.depositWeeks.map((w) => `<option value="${w}" ${w === wk ? "selected" : ""}>${w}주</option>`).join("")}</select></div></div>
          ${canComp ? `<div><label>이자 방식</label><div class="seg"><label><input type="radio" name="comp" value="0" checked data-live>단리<small>원금에만 이자</small></label><label><input type="radio" name="comp" value="1" data-live>복리<small>이자에도 이자</small></label></div></div>` : `<p class="note">복리 예금은 ${settings.compoundFrom}학년부터 열려요.</p>`}
          <div id="deppreview">${depPreviewHTML(amt, R.deposit, wk, canComp)}</div>
          <div><button class="btn" type="submit">예금 들기</button></div>
        </form></div>
      <div class="sec"><div class="sec-h"><h2>내 예금</h2></div>
        <table class="ledger"><thead><tr><th>예금</th><th class="r">원금</th><th class="r">이자</th><th>남은 기간</th><th></th></tr></thead><tbody>
        ${myDeps.map((d) => `<tr><td>${d.weeks}주 ${d.compound ? "복리" : "단리"} <span class="note">주 ${d.rate}%</span></td><td class="r num">${d.principal}</td><td class="r num plus">+${d.accrued}</td>
          <td>${d.status === "active" ? `<div class="mini"><span style="width:${((d.weeks - d.left) / d.weeks) * 100}%"></span></div><span class="note">${d.left}주 남음</span>` : d.status === "done" ? "만기 — 지갑으로" : "중도 해지"}</td>
          <td>${d.status === "active" ? `<button class="linkbtn" data-act="breakdep" data-id="${d.id}">해지</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">아직 예금이 없어요.</td></tr>`}
        </tbody></table>
        <p class="note">만기 전에 해지하면 원금만 돌려받고 그동안의 이자는 포기해요.</p></div>
    </div>`;
  }
  if (tab === "loan") body = !canLoan ? `<div class="locked"><b>${settings.loanFrom}학년이 되면 열려요.</b><p>대출은 돈을 빌리고, 약속한 날까지 이자를 더해 갚는 거예요. 잘 갚으면 신용이 올라요.</p></div>` : `
    <div class="cols">
      <div class="sec"><div class="sec-h"><h2>내 신용 ${conceptTip("신용")}</h2></div>
        <div class="credit">${stars(me.credit || 3)}<div><b class="num">${me.credit || 3}</b> / 5 · 빌릴 수 있는 돈 <b class="num">${creditLimit(me.credit || 3)}</b>${CURRENCY}</div></div>
        <p class="note">기간 안에 다 갚으면 신용 +1, 기간을 넘기면(연체) 신용 −1. 신용 2 이하는 빌릴 수 없어요.</p>
        <form class="form" data-form="borrow">
          <div class="row"><div><label>빌릴 돈 (${CURRENCY})</label><input type="number" name="amt" min="1" max="${creditLimit(me.credit || 3)}" required class="num" data-live></div>
            <div><label>기간</label><select name="weeks" data-live>${[2, 4].map((w) => `<option value="${w}">${w}주</option>`).join("")}</select></div></div>
          <div id="loanpreview" class="note">주 ${R.loan}% 이자가 남은 빚에 매주 붙어요.</div>
          <div><button class="btn" type="submit" ${myLoans.some((l) => l.status !== "repaid") ? "disabled" : ""}>빌리기</button></div>
        </form></div>
      <div class="sec"><div class="sec-h"><h2>내 대출</h2></div>
        <table class="ledger"><thead><tr><th>대출</th><th class="r">빌린 돈</th><th class="r">남은 빚</th><th>상태</th></tr></thead><tbody>
        ${myLoans.map((l) => `<tr><td>${l.weeks}주 <span class="note">주 ${l.rate}%</span></td><td class="r num">${l.principal}</td><td class="r num ${l.owed ? "minus" : ""}">${l.owed}</td>
          <td>${l.status === "repaid" ? "다 갚음" : `${l.status === "overdue" ? `<b class="minus">연체</b>` : `${Math.max(l.left, 0)}주 남음`} <form class="inline" data-form="repay" data-id="${l.id}"><input type="number" name="amt" min="1" max="${l.owed}" value="${Math.min(l.owed, Math.max(wallet, 0)) || l.owed}" class="num"><button class="btn sm">갚기</button></form>`}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">빌린 돈이 없어요.</td></tr>`}
        </tbody></table></div>
    </div>`;
  if (tab === "shop") {
    const pidx = priceIndex(shop);
    body = `
    <p class="lede">사고 싶은 것이 ‘필요’인지 ‘욕구’인지 먼저 생각해 보세요. ${conceptTip("필요와 욕구")} ${conceptTip("기회비용")}</p>
    <table class="ledger"><thead><tr><th>물건</th><th class="r" style="width:90px">값</th><th style="width:44%">대신 ${settings.depositWeeks[1]}주 정기예금에 넣는다면 (기회비용)</th><th style="width:70px"></th></tr></thead><tbody>
    ${shop.map((i) => { const b = i.history[0]?.price || i.price, up = i.price > b; const pv = depositPreview(i.price, R.deposit, settings.depositWeeks[1], false); return `<tr><td>${esc(i.name)}</td><td class="r num">${i.price}${up ? ` <span class="minus note">▲${i.price - b}</span>` : ""}</td><td class="note">${pv.total}${CURRENCY}로 불어나요 (+${pv.interest})</td><td><button class="btn sm ${i.price > wallet ? "line" : ""}" data-act="buy" data-id="${i.id}" ${i.price > wallet ? "disabled" : ""}>사기</button></td></tr>`; }).join("")}
    </tbody></table>
    ${g >= 5 ? `<p class="note">지금 물가 지수 <b class="num">${pidx}</b> (1주차 = 100). ${conceptTip("물가")} 값이 오르면 같은 돈으로 살 수 있는 것이 줄어요.</p>` : ""}`;
  }
  if (tab === "concepts") body = conceptCards(g);
  return shell(settings.bankName, `${me.job || ""} · 월급 ${me.salary || 0}${CURRENCY} · ${settings.week}주차`, `
    <div class="passbook four">
      <div><div class="l">지갑</div><div class="v">${fmt(wallet)}<small>${CURRENCY}</small></div></div>
      <div><div class="l">자유 저축 · 주 ${R.savings}%</div><div class="v">${fmt(sav)}<small>${CURRENCY}</small></div></div>
      <div><div class="l">정기예금 · 주 ${R.deposit}%</div><div class="v">${fmt(depSum)}<small>${CURRENCY}</small></div></div>
      <div><div class="l">${canLoan ? "남은 빚" : "학급 공공재 기금"}</div><div class="v ${canLoan && debt ? "minus" : ""}">${fmt(canLoan ? debt : fund(tx, "tax"))}<small>${CURRENCY}</small></div>${canLoan ? `<div class="note">신용 ${stars(me.credit || 3)}</div>` : `<div class="note">우리가 낸 소득세</div>`}</div>
    </div>
    <div class="tabs" style="margin-top:22px">${tabs.map(([k, l]) => `<button data-act="btab" data-t="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>${body}`, { stages: false });
}

function depPreviewHTML(amt, rate, weeks, canComp) {
  amt = Number(amt) || 0; weeks = Number(weeks) || 4;
  const s = depositPreview(amt, rate, weeks, false), c = depositPreview(amt, rate, weeks, true);
  if (!canComp) return `<div class="hint">${weeks}주 뒤 <b class="num">${fmt(s.total)}</b>${CURRENCY}을 돌려받아요 (이자 +${s.interest}). 단리: 원금 ${amt} × ${rate}% = 매주 ${Math.floor((amt * rate) / 100)}${CURRENCY}씩.</div>`;
  return `<table class="ledger compare"><thead><tr><th>주</th>${s.rows.map((_, i) => `<th class="r">${i + 1}</th>`).join("")}</tr></thead><tbody>
    <tr><td>단리</td>${s.rows.map((v) => `<td class="r num">${v}</td>`).join("")}</tr>
    <tr><td>복리</td>${c.rows.map((v, i) => `<td class="r num ${v > s.rows[i] ? "plus" : ""}">${v}</td>`).join("")}</tr></tbody></table>
    <p class="note">${weeks}주 뒤 단리 ${s.total}${CURRENCY}, 복리 ${c.total}${CURRENCY}. 기간이 길수록 차이가 커져요.</p>`;
}

function conceptCards(g) {
  return `<div class="cards">${CONCEPT_AREAS.map((a) => `<section><h3>${a}</h3>${CONCEPTS.filter((c) => c.area === a).map((c) => `<div class="card ${g >= c.from ? "" : "lock"}"><div class="ch"><b>${c.k}</b><span class="note">${c.from}학년~</span></div><p>${esc(c.say)}</p><span class="note">${g >= c.from ? "앱에서: " + esc(c.where) : "아직 잠겨 있어요"}</span></div>`).join("")}</section>`).join("")}</div>`;
}

async function vConcepts() {
  const g = store.session.role === "teacher" ? 6 : S.cls.grade;
  return shell("경제 개념 카드", "학교 화폐로 배우는 초등 경제·금융 개념", `
    <p class="lede">초등 금융교육 4영역(돈과 소득, 소비와 지출, 저축과 투자, 신용과 금융 안전)에 세금과 공공을 더했습니다.<br>초등학생에게 어려운 신용·대출은 5학년부터 열립니다.</p>
    ${conceptCards(g)}
    ${store.session.role === "teacher" ? `<div class="sec" style="margin-top:28px"><div class="sec-h"><h2>근거 자료</h2></div><table class="ledger"><tbody>${SOURCES.map((s) => `<tr><td><a href="${s.u}" target="_blank" rel="noopener">${esc(s.t)}</a><div class="note" style="margin:2px 0 0">${esc(s.why)}</div></td></tr>`).join("")}</tbody></table></div>` : ""}`, { stages: false });
}

/* ============ 단원 설계 지도 ============ */
async function vUnits() {
  const units = await store.units();
  const done = units.filter((u) => u.status === "설계 완료").length;
  return shell("단원 설계 지도", "학년 × 경·세·제·민 · 전학공 공동 설계", `
    <p class="lede">모든 학년이 같은 시기에 같은 단계의 단원을 배웁니다.<br>칸을 누르면 단원 설계안을 보고 고칠 수 있습니다. <b class="num">${done}</b> / ${units.length}개 설계 완료.</p>
    <table class="matrix"><thead><tr><th style="width:76px"></th>${STAGES.map((s) => `<th><span class="h">${s.hanja}</span>${s.scope} · ${s.months[0]}~${s.months[s.months.length - 1]}월</th>`).join("")}</tr></thead><tbody>
    ${[1, 2, 3, 4, 5, 6].map((g) => `<tr><th>${g}학년</th>${STAGES.map((s) => { const u = units.find((x) => x.grade === g && x.stage === s.key); return `<td><a href="#/unit/${u?.id}">${esc(u?.title || "")}<span class="st ${u?.status === "설계 완료" ? "done" : ""}">${u?.status === "설계 완료" ? "● 설계 완료" : "○ " + esc(u?.status || "")}</span></a></td>`; }).join("")}</tr>`).join("")}
    </tbody></table>
    <p class="note">단원명은 예시입니다. 학년 전학공이 성취기준에 맞춰 확정합니다.<br>2년차에는 한 학년 올라간 학생이 같은 단계의 다음 학년 단원을 배워 배움이 세로로 이어집니다.</p>`, { stages: false });
}

async function vUnit(id) {
  const u = (await store.units()).find((x) => x.id === id);
  if (!u) return shell("단원", "", `<div class="empty">단원을 찾을 수 없어요.</div>`, { stages: false });
  const st = stageBy(u.stage);
  if (S.editing === id) return shell(`${u.grade}학년 ${st.hanja} 단원 고치기`, u.title, unitForm(u), { stages: false });
  const empty = !u.lessons?.length;
  return shell(`${u.grade}학년 ${st.hanja} ${st.scope}`, st.theme, `
    <div class="unit-head"><div><div class="meta"><a href="#/units">← 단원 설계 지도</a></div><h2>${esc(u.title)}</h2><div class="meta">${st.months.join("·")}월 · 핵심 가치 ${st.value} · ${u.author ? "설계 " + esc(u.author) : "설계자 미정"}</div></div>
      <div class="noprint" style="display:flex;gap:8px;align-items:start"><button class="btn line" data-act="print">인쇄</button><button class="btn" data-act="edit" data-id="${u.id}">고치기</button></div></div>
    ${empty ? `<div class="hint">아직 설계안이 비어 있습니다.<br>‘고치기’를 눌러 성취기준과 차시별 S·I·L·H·A·K 계획을 채워 주세요. 4학년 제(濟) ‘우리 학교 공공재 탐험대’가 예시입니다.</div>` : ""}
    <div class="kv" style="margin-top:14px">
      <div>단계 중심 질문</div><div>${esc(st.q)}</div>
      <div>단원 성취기준</div><div>${(u.standards || []).map((x) => `<div>${esc(x)}</div>`).join("") || "–"}</div>
      <div>관련 교과</div><div>${esc(u.subjects || "–")}</div>
      <div>핵심 개념</div><div>${esc(u.concepts || st.concepts)}</div>
      <div>정·약·용 연계</div><div>${esc(u.values || "–")}</div>
      <div>산출물</div><div>${esc(u.output || "–")}</div>
    </div>
    <div class="sec" style="margin-top:26px"><div class="sec-h"><h2>차시별 S·I·L·H·A·K 교수·학습 및 평가 계획</h2></div>
    <table class="ledger"><thead><tr><th style="width:52px">차시</th><th style="width:44px">단계</th><th style="width:52px">교과</th><th>질문</th><th>주요 활동</th><th style="width:170px">평가 방법</th></tr></thead><tbody>
    ${(u.lessons || []).map((l, i) => `<tr><td class="num">${i + 1}</td><td><span class="steptag">${l.step}</span></td><td>${esc(l.subject)}</td><td>${esc(l.q)}</td><td>${esc(l.act)}</td><td style="font-size:13px">${esc(l.eval || "")}</td></tr>`).join("") || `<tr><td colspan="6" class="empty">차시 계획이 없습니다.</td></tr>`}
    </tbody></table></div>`, { stages: false });
}

function unitForm(u) {
  const ls = u.lessons?.length ? u.lessons : STEPS.map((s) => ({ step: s.k, subject: "", q: "", act: "", eval: "" }));
  return `<form class="form" data-form="unit" data-id="${u.id}">
    <div class="row"><div><label>단원명</label><input type="text" name="title" value="${esc(u.title)}" required></div>
      <div style="flex:0 0 160px"><label>상태</label><select name="status">${["예시", "설계 중", "설계 완료"].map((x) => `<option ${u.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div style="flex:0 0 180px"><label>설계</label><input type="text" name="author" value="${esc(u.author || "")}" placeholder="예) 4학년 전학공"></div></div>
    <div><label>단원 성취기준 (한 줄에 하나)</label><textarea name="standards" rows="4">${esc((u.standards || []).join("\n"))}</textarea></div>
    <div class="row"><div><label>관련 교과</label><input type="text" name="subjects" value="${esc(u.subjects || "")}"></div><div><label>핵심 개념</label><input type="text" name="concepts" value="${esc(u.concepts || "")}"></div></div>
    <div class="row"><div><label>정·약·용 연계</label><input type="text" name="values" value="${esc(u.values || "")}"></div><div><label>산출물</label><input type="text" name="output" value="${esc(u.output || "")}"></div></div>
    <table class="ledger"><thead><tr><th style="width:60px">단계</th><th style="width:80px">교과</th><th>질문</th><th>주요 활동</th><th>평가 방법</th></tr></thead><tbody>
    ${ls.map((l, i) => `<tr><td><select name="step${i}">${STEPS.map((s) => `<option ${s.k === l.step ? "selected" : ""}>${s.k}</option>`).join("")}</select></td>
      <td><input type="text" name="subject${i}" value="${esc(l.subject)}"></td><td><input type="text" name="q${i}" value="${esc(l.q)}"></td><td><input type="text" name="act${i}" value="${esc(l.act)}"></td><td><input type="text" name="eval${i}" value="${esc(l.eval || "")}"></td></tr>`).join("")}
    </tbody></table>
    <input type="hidden" name="n" value="${ls.length}">
    <div class="row"><div style="flex:0"><button class="btn" type="submit">저장</button></div><div style="flex:0"><button class="btn line" type="button" data-act="addlesson">차시 추가</button></div><div style="flex:0"><button class="btn line" type="button" data-act="canceledit">취소</button></div></div>
  </form>`;
}

/* ============ 수업 도구함 ============ */
async function vKit(tab = S.ktab || "letter") {
  S.ktab = tab;
  const st = stageBy(S.stage);
  const band = bandOf(S.cls.grade);
  let body = "";
  if (tab === "letter") body = `
    <div class="cols"><div class="letter">
      <div style="display:flex;justify-content:space-between;align-items:start">${SEAL}<div class="note" style="text-align:right;margin:0">${esc(CONFIG.SCHOOL_NAME)}<br>${esc(S.cls.name)}</div></div>
      <h3 style="margin-top:18px">다산 편지 — ${st.hanja} ${esc(st.theme)}</h3>
      <div class="note">${st.months.join("·")}월 · 경제 수업에서 아이가 품은 질문을 집에서도 이어 주세요.</div>
      <div class="q-big">“${esc(st.q)}”</div>
      <p style="font-size:14px">이번 달 우리 반은 <b>${esc(st.acts)}</b>을(를) 합니다. 저녁 식탁에서 아래 질문으로 가족 대화를 나누고, 아이가 생각을 적어 오게 해 주세요.</p>
      <ol style="font-size:14px;padding-left:18px">${K_QUESTIONS[band].map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
      <div style="font-size:12px;color:var(--muted);margin:14px 0 6px">아이가 적는 칸</div><div class="lines"><div></div><div></div><div></div></div>
      <p class="note" style="margin-top:14px">용돈 금액이나 가정 형편은 묻거나 비교하지 않습니다.</p>
    </div>
    <div><div class="hint">위쪽 단계(經·世·濟·民)를 바꾸면 편지 내용이 그 단계로 바뀝니다.<br>인쇄하거나 알림장·학교 앱에 붙여 보내세요.</div><button class="btn" style="margin-top:12px" data-act="print">편지 인쇄</button></div></div>`;
  if (tab === "observe") body = `
    <table class="ledger"><thead><tr><th style="width:130px">관찰 영역</th><th>관찰 준거</th><th style="width:210px">충분 · 보완 · 해당 없음</th><th style="width:28%">관찰 근거와 개선 의견</th></tr></thead><tbody>
    ${OBSERVE.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td><td><div class="lv"><button>충분</button><button>보완</button><button>해당 없음</button></div></td><td><div style="border-bottom:1px solid var(--line);height:26px"></div></td></tr>`).join("")}
    </tbody></table><p class="note">S·I·L·H·A·K 실증수업 관찰 체크리스트(연구과제 3).<br>한 차시에서 모든 단계를 요구하지 않고 단원 설계안과 함께 검토합니다.</p><button class="btn line noprint" data-act="print">인쇄</button>`;
  if (tab === "steps") body = `
    <table class="ledger"><thead><tr><th style="width:150px">단계</th><th>학생 활동</th><th>평가 요소</th><th>평가 방법·도구</th></tr></thead><tbody>
    ${[["생활 속 경제 현상 관찰 및 문제 발견", "생활 속 경제 현상 발견", "관찰 체크리스트"],
       ["경제 질문 생성 및 탐구 질문 선정", "질문의 수와 수준(사실·해석·가치·실천)", "질문 보드, 질문 수준 루브릭"],
       ["자료 조사, 토의, 인터뷰를 통한 경제 개념 이해", "경제 개념 이해", "형성평가, 개념 설명하기"],
       ["모의 경제활동 및 체험을 통한 질문의 답 확인", "합리적 의사결정", "수행평가(관찰), 계획서"],
       ["배운 내용을 가정과 일상생활에 적용", "생활 속 적용과 제안", "산출물 평가, 자치회 피드백"],
       ["경제적 선택 성찰, 배움 공유 및 나눔 실천", "공동체 가치 성찰", "자기성찰 평가, 정·약·용 성장 기준"]]
      .map((r, i) => `<tr><td><span class="steptag">${STEPS[i].k}</span> ${STEPS[i].ko}</td><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}
    </tbody></table>`;
  return shell("수업 도구함", "다산 편지 · 관찰 체크리스트 · 단계별 평가", `
    <div class="tabs noprint"><button data-act="ktab" data-t="letter" class="${tab === "letter" ? "on" : ""}">다산 편지</button><button data-act="ktab" data-t="observe" class="${tab === "observe" ? "on" : ""}">수업 관찰 체크리스트</button><button data-act="ktab" data-t="steps" class="${tab === "steps" ? "on" : ""}">단계별 과정 중심 평가</button></div>${body}`, { stages: tab === "letter" });
}

/* ============ 학급 만들기 (Supabase, 첫 로그인) ============ */
function vSetup() {
  return `<div class="gate"><div class="gate-top">${SEAL}<div><b>학급 만들기</b><br><span>처음 한 번만 하면 됩니다</span></div></div>
  <div style="padding:34px;max-width:560px"><form class="form" data-form="setup">
    <div class="row"><div><label>학년</label><input type="number" name="grade" min="1" max="6" required></div><div><label>반</label><input type="number" name="classNo" min="1" max="20" required></div><div><label>학생 수</label><input type="number" name="count" min="1" max="40" required></div></div>
    <div><label>학급 코드 (학생이 로그인할 때 입력)</label><input type="text" name="code" required placeholder="예) HJ4-2"></div>
    <button class="btn" type="submit">만들기</button>
  </form><div id="pins"></div></div></div>`;
}

/* ============ 라우터 ============ */
async function render() {
  const root = document.getElementById("root");
  const ses = store.session;
  if (!ses) return gate();
  if (!S.cls || S.cls.id !== ses.classId) {
    if (!ses.classId) { root.innerHTML = vSetup(); return; }
    S.cls = await store.getClass(ses.classId);
    if (ses.role === "teacher") S.classes = await store.myClasses();
    S.students = await store.students(ses.classId);
  }
  const [r, rawArg] = location.hash.slice(2).split("/");
  const arg = rawArg ? decodeURIComponent(rawArg) : rawArg;
  const teacher = ses.role === "teacher";
  let html;
  try {
    if (teacher) {
      html = r === "board" ? await vBoard() : r === "growth" ? await vGrowth() : r === "bank" ? await vBank() : r === "school" ? await vSchoolBank() : r === "concepts" ? await vConcepts()
        : r === "units" ? await vUnits() : r === "unit" ? await vUnit(arg) : r === "kit" ? await vKit() : await vToday();
    } else {
      html = r === "board" ? await vBoard() : r === "practice" ? await vPractice() : r === "passbook" ? await vDasan() : r === "concepts" ? await vConcepts() : await vNote();
    }
  } catch (e) { html = shell("오류", "", `<div class="hint">${esc(e.message)}</div>`, { stages: false }); }
  root.innerHTML = html;
}
async function reloadStudents() { S.students = await store.students(S.cls.id); }

/* ============ 이벤트 ============ */
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
  const a = b.dataset.act;
  try {
    if (a === "stage") { S.stage = b.dataset.k; render(); }
    if (a === "logout") { await store.logout(); S.cls = null; location.hash = ""; render(); }
    if (a === "reset") { store.reset(); S.cls = null; toast("예시 데이터로 되돌렸어요"); render(); }
    if (a === "pick") { await store.updateQuestion(b.dataset.id, { picked: b.dataset.v === "1" }); render(); }
    if (a === "rate") { await store.setRating(S.cls.id, b.dataset.s, b.dataset.v, Number(b.dataset.l)); render(); }
    if (a === "gtab") { S.gtab = b.dataset.t; render(); }
    if (a === "ktab") { S.ktab = b.dataset.t; render(); }
    if (a === "print") { try { window.print(); } catch { toast("인쇄는 배포한 사이트에서 할 수 있어요"); } }
    if (a === "edit") { S.editing = b.dataset.id; render(); }
    if (a === "canceledit") { S.editing = null; render(); }
    if (a === "addlesson") {
      const tb = b.closest("form").querySelector("tbody"); const n = b.closest("form").querySelector("[name=n]");
      const i = Number(n.value); n.value = i + 1;
      tb.insertAdjacentHTML("beforeend", `<tr><td><select name="step${i}">${STEPS.map((s) => `<option>${s.k}</option>`).join("")}</select></td><td><input type="text" name="subject${i}"></td><td><input type="text" name="q${i}"></td><td><input type="text" name="act${i}"></td><td><input type="text" name="eval${i}"></td></tr>`);
    }
    if (a === "settle" || a === "settleall") {
      const ids = a === "settle" ? [S.cls.id] : (await store.schoolSummary()).map((r) => r.cls.id);
      if (!(await ask(a === "settle" ? `${S.cls.name} 주간 결산을 할까요? 저축·예금 이자가 붙고, 만기 예금이 지갑으로 돌아갑니다.` : `학교 전체 ${ids.length}개 학급의 주간 결산을 할까요?`))) return;
      const o = await store.settle(ids);
      toast(`결산 완료 — 저축 이자 ${o.savings ?? 0}, 예금 이자 ${o.deposit ?? 0}, 만기 ${o.matured ?? 0}건`); render();
    }
    if (a === "btab") { S.btab = b.dataset.t; render(); }
    if (a === "ratestep") { const i = b.closest("form").baseRate; i.value = Math.max(0, Math.min(10, Number(i.value) + Number(b.dataset.d))); }
    if (a === "buy") {
      const it = (await store.shop()).find((x) => x.id === b.dataset.id);
      if (!(await ask(`${it.name}을(를) ${it.price}${CURRENCY}에 살까요? 꼭 필요한지 한 번 더 생각해 봐요.`))) return;
      await store.buy(store.session.studentId, it.id); toast("샀어요"); render();
    }
    if (a === "breakdep") {
      if (!(await ask("만기 전에 해지하면 원금만 돌려받고 그동안 붙은 이자는 사라져요. 해지할까요?"))) return;
      await store.breakDeposit(b.dataset.id); toast("해지했어요"); render();
    }
    if (a === "delitem") { if (!(await ask("이 물건을 가게에서 뺄까요?"))) return; await store.deleteItem(b.dataset.id); render(); }
    if (a === "classsw") { store.setSession({ ...store.session, classId: b.dataset.id }); S.cls = null; render(); }
    if (a === "signup") {
      const f = b.closest("form"); await store.teacherSignUp(f.email.value, f.pw.value); render();
    }
  } catch (err) { toast(err.message); }
});

document.addEventListener("change", async (e) => {
  const el = e.target; const a = el.dataset.act; if (!a) return;
  try {
    if (a === "retype") { await store.updateQuestion(el.dataset.id, { qtype: el.value }); render(); }
    if (a === "paykind") { S.payKind = el.value; render(); }
    if (a === "checkall") { document.querySelectorAll("input[name=pick]").forEach((c) => (c.checked = el.checked)); payCount(); }
    if (a === "paypick") payCount();
    if (a === "itemprice" || a === "itemname") {
      const it = (await store.shop()).find((x) => x.id === el.dataset.id);
      await store.saveItem({ id: it.id, name: a === "itemname" ? el.value : it.name, price: a === "itemprice" ? Number(el.value) : it.price });
      toast(a === "itemprice" ? "값을 바꿨어요 — 물가 지수가 다시 계산됩니다" : "저장했어요"); render();
    }
    if (a === "classsel") { store.setSession({ ...store.session, classId: el.value }); S.cls = null; render(); }
    if (a === "job" || a === "salary") {
      const s = S.students.find((x) => x.id === el.dataset.id);
      const patch = { job: s.job, salary: s.salary, nickname: s.nickname };
      patch[a] = a === "salary" ? Number(el.value) : el.value;
      await store.updateStudent(s.id, patch); await reloadStudents(); toast("저장했어요");
    }
  } catch (err) { toast(err.message); }
});

document.addEventListener("submit", async (e) => {
  const f = e.target; const k = f.dataset.form; if (!k) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  try {
    if (k === "teacher") { await store.teacherLogin(v.email, v.pw); location.hash = "#/today"; render(); }
    if (k === "student") { await store.studentLogin(v.code, v.num, v.pin); location.hash = "#/note"; render(); }
    if (k === "question") {
      const sid = store.session.role === "student" ? store.session.studentId : v.sid || null;
      await store.addQuestion({ classId: S.cls.id, studentId: sid, text: v.text.trim(), qtype: v.qtype, stage: S.stage, step: v.step });
      toast("질문을 올렸어요"); render();
    }
    if (k === "practice") { await store.addPractice({ classId: S.cls.id, studentId: store.session.studentId, value: v.value, place: v.place, text: v.text.trim() }); toast("기록장에 적었어요"); render(); }
    if (k === "move") {
      const amt = Number(v.amt), sid = store.session.studentId;
      if (v.kind === "give") { await store.give(sid, amt); toast("나눔 저금통에 넣었어요"); }
      else { await store.moveSavings(sid, amt, v.kind); toast(v.kind === "in" ? "자유 저축에 넣었어요" : "지갑으로 꺼냈어요"); }
      render();
    }
    if (k === "pay") {
      const ids = [...document.querySelectorAll("input[name=pick]:checked")].map((c) => c.value);
      if (!ids.length) throw new Error("받을 학생을 골라 주세요.");
      const kind = v.kind, set = await store.settings();
      if (kind === "월급") {
        if (!(await ask(`${ids.length}명에게 역할별 월급을 줄까요? 소득세 ${set.incomeTax}%를 떼고 지갑에 들어갑니다.`))) return;
        for (const sid of ids) { const st = S.students.find((x) => x.id === sid); if (st.salary > 0) await store.pay({ classId: S.cls.id, studentIds: [sid], amount: Number(st.salary), kind: "월급", memo: v.memo || `${st.job} 월급`, taxed: true }); }
      } else {
        const amt = Number(v.amount);
        if (!(await ask(`${ids.length}명에게 ${amt}${CURRENCY}씩 ${kind}을 줄까요?${kind === "수당" ? ` 소득세 ${set.incomeTax}%를 뗍니다.` : ""}`))) return;
        await store.pay({ classId: S.cls.id, studentIds: ids, amount: amt, kind, memo: v.memo, taxed: kind === "수당" });
      }
      toast("지급했어요"); render();
    }
    if (k === "settings") {
      await store.saveSettings({ baseRate: Number(v.baseRate), incomeTax: Number(v.incomeTax), compoundFrom: Number(v.compoundFrom), loanFrom: Number(v.loanFrom) });
      toast("학교 은행 설정을 바꿨어요. 새로 드는 예금·대출부터 새 금리가 적용됩니다."); render();
    }
    if (k === "item") { await store.saveItem({ name: v.name.trim(), price: Number(v.price) }); toast("가게에 더했어요"); render(); }
    if (k === "deposit") {
      const amt = Number(v.amt), wk = Number(v.weeks), comp = v.comp === "1";
      if (!(await ask(`${amt}${CURRENCY}을 ${wk}주 동안 ${comp ? "복리" : "단리"} 정기예금에 맡길까요? 만기 전에 해지하면 이자를 받지 못해요.`))) return;
      await store.openDeposit(store.session.studentId, amt, wk, comp); S.depAmt = null; toast("예금에 가입했어요"); render();
    }
    if (k === "borrow") {
      const amt = Number(v.amt), wk = Number(v.weeks);
      if (!(await ask(`${amt}${CURRENCY}을 ${wk}주 동안 빌릴까요? 남은 빚에 매주 이자가 붙고, 늦게 갚으면 신용이 내려가요.`))) return;
      await store.borrow(store.session.studentId, amt, wk); toast("빌렸어요. 꼭 기간 안에 갚아요"); render();
    }
    if (k === "repay") { await store.repay(f.dataset.id, Number(v.amt)); toast("갚았어요"); render(); }
    if (k === "unit") {
      const n = Number(v.n), lessons = [];
      for (let i = 0; i < n; i++) { if ((v["q" + i] || v["act" + i] || "").trim()) lessons.push({ step: v["step" + i], subject: v["subject" + i], q: v["q" + i], act: v["act" + i], eval: v["eval" + i] }); }
      const u = (await store.units()).find((x) => x.id === f.dataset.id);
      await store.saveUnit({ ...u, title: v.title, status: v.status, author: v.author, standards: v.standards.split("\n").map((x) => x.trim()).filter(Boolean), subjects: v.subjects, concepts: v.concepts, values: v.values, output: v.output, lessons });
      S.editing = null; toast("저장했어요"); render();
    }
    if (k === "setup") {
      const pins = await store.createClass({ grade: Number(v.grade), classNo: Number(v.classNo), code: v.code.trim(), count: Number(v.count) });
      const cls = await store.myClasses(); store.setSession({ ...store.session, classId: cls[0].id });
      $("#pins").innerHTML = `<div class="sec" style="margin-top:24px"><div class="sec-h"><h2>학생 비밀번호 — 인쇄해서 나눠 주세요</h2></div><table class="ledger"><tbody>${pins.map((p) => `<tr><td class="num">${p.number}번</td><td class="num">${p.pin}</td></tr>`).join("")}</tbody></table><button class="btn" data-act="print">인쇄</button> <a class="btn line" href="#/today" style="text-decoration:none;display:inline-block" onclick="location.reload()">시작하기</a></div>`;
    }
  } catch (err) { toast(err.message); }
});

function payCount() { const n = document.querySelectorAll("input[name=pick]:checked").length; const el = $("#paycount"); if (el) el.textContent = n; }

document.addEventListener("input", async (e) => {
  const f = e.target.closest("form");
  if (!f || !e.target.hasAttribute("data-live")) return;
  const set = await store.settings(), R = rates(set);
  if (f.dataset.form === "deposit") {
    S.depAmt = Number(f.amt.value); S.depWk = Number(f.weeks.value);
    $("#deppreview").innerHTML = depPreviewHTML(f.amt.value, R.deposit, f.weeks.value, S.cls.grade >= set.compoundFrom);
  }
  if (f.dataset.form === "borrow") {
    const amt = Number(f.amt.value) || 0, wk = Number(f.weeks.value);
    let owed = amt; for (let i = 0; i < wk; i++) owed += Math.ceil((owed * R.loan) / 100);
    $("#loanpreview").innerHTML = `${wk}주 동안 한 번도 갚지 않으면 <b class="num">${owed}</b>${CURRENCY}을 갚아야 해요 (이자 +${owed - amt}).`;
  }
});

window.addEventListener("hashchange", () => { S.editing = null; render(); });

(async () => {
  store = await makeStore();
  render();
})();
