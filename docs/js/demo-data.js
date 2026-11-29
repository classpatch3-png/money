// 시연용 예시 데이터 — 브라우저(localStorage)에만 저장됩니다.
// 학생은 번호와 별명만 씁니다(실명·개인정보 없음).
import { DEFAULT_SETTINGS } from "./economy.js";

const NICK = ["다람쥐","너구리","수달","고라니","부엉이","반딧불","도토리","솔방울","청설모","두루미","까치","해오라기",
  "참새","제비","오소리","산토끼","박새","고슴도치","미루나무","물총새","개구리","소나무","느티나무","원앙",
  "버들치","쑥부쟁이","민들레","갈대","은행잎","단풍잎"];
const JOBS = [["은행원",300],["회계사",300],["환경 지킴이",250],["우유 배달",200],["칠판 지기",200],["도서 사서",250],
  ["식물 돌보미",200],["전기 절약관",200],["신문 기자",250],["우체부",200],["정리 정돈",200],["학급 일기",200]];

export const UNIT_TITLES = {
  1: ["갖고 싶은 것, 필요한 것", "바꿔 쓰면 좋아요", "모두의 물건 아껴 쓰기", "고마운 동네 가게"],
  2: ["우리 반 가게 놀이", "함께 만들고 나눠요", "학교에서 일하는 고마운 분들", "우리 동네 사람들의 일"],
  3: ["내 용돈 설계사", "학년 생산·교환 프로젝트", "학교 물건의 값", "우리 동네 시장 탐험"],
  4: ["똑똑한 소비자", "학급 간 거래와 협력", "우리 학교 공공재 탐험대", "에코마을 가게 지도"],
  5: ["1인 1역 월급날", "공정한 일터 만들기", "금융사기로부터 우리 학교 지키기", "에코마을에서 일하는 사람들"],
  6: ["나의 금융 생활 설계", "학년 협동조합", "세금은 어디로 갈까", "에코마을 상생 장터"],
};

const PUBLIC_GOODS = {
  standards: [
    "[4경제-제01] 학교 공공자원의 개념과 가치를 이해하고 공공의 이익을 위한 공동자원의 필요성을 설명한다.",
    "[4경제-제02] 학교 공동자원의 이용 및 관리 과정에서 발생하는 경제 문제를 발견하고 다양한 자료를 활용하여 해결 방안을 탐색한다.",
    "[4경제-제03] 자원의 희소성을 이해하고 공동체의 이익을 고려하여 합리적인 경제적 의사결정을 한다.",
    "[4경제-제04] 공공자원의 공정한 이용과 효율적인 관리의 중요성을 인식하고 책임 있는 경제생활을 실천한다.",
  ],
  subjects: "사회, 국어, 수학, 도덕",
  concepts: "공공재, 공공서비스, 희소성, 공공의 이익, 책임",
  values: "約 아껴 쓰기, 用 이롭게 쓰기",
  output: "우리 학교 공동자원 탐험 지도, 학교 공동자원 개선 제안서",
  lessons: [
    { step: "S", subject: "사회", q: "우리 학교에는 모두가 사용하는 시설과 물품이 무엇이 있을까요?", act: "우리 학교 공동자원 탐험지도 만들기", eval: "관찰 체크리스트" },
    { step: "I", subject: "국어", q: "학교의 공동자원을 이용하면서 어떤 문제가 발생할까요?", act: "공동시설 관리 문제 발견하고 탐구 질문 선정하기", eval: "질문 보드, 질문 수준 루브릭" },
    { step: "L", subject: "사회", q: "학교의 공동시설은 어떻게 마련되고 관리될까요?", act: "공공재와 공공서비스의 기초 개념 이해하고 경제적 가치 탐구하기", eval: "형성평가, 개념 설명하기" },
    { step: "H", subject: "수학", q: "한정된 예산으로 학교의 공동시설을 어떻게 개선할 수 있을까요?", act: "의견 조사를 표와 막대그래프로 나타내고 100만 원 예산 편성하기", eval: "수행평가(관찰), 예산 편성 계획서" },
    { step: "A", subject: "국어", q: "모두가 편리하게 학교의 공동자원을 이용하려면 어떻게 해야 할까요?", act: "학교 공동자원 개선 제안서 작성하고 자치회에 제안하기", eval: "산출물 평가, 자치회 피드백" },
    { step: "K", subject: "도덕", q: "모두를 위한 경제생활을 실천하기 위해 우리는 무엇을 할 수 있을까요?", act: "정·약·용 실천 약속 및 자기 성찰하기", eval: "자기성찰 평가, 정·약·용 성장 기준" },
  ],
  author: "4학년 전학공",
};

const ECO_MAP = {
  status: "설계 중", author: "4학년 전학공(초안)",
  subjects: "사회, 국어, 도덕, 창의적 체험활동", concepts: "지역경제, 가격, 상생, 나눔", values: "正 바르게 벌기, 用 이롭게 쓰기",
  output: "에코마을 가게 지도, 장터 수익 나눔 계획서",
  standards: ["[4사] 지역의 경제활동과 사람들의 일을 조사한다. (학년 전학공에서 코드 확정)"],
  lessons: [
    { step: "S", subject: "사회", q: "우리 동네에는 어떤 가게와 일터가 있을까요?", act: "에코마을 가게 지도 그리기", eval: "관찰 체크리스트" },
    { step: "I", subject: "국어", q: "가게 주인은 가격을 어떻게 정할까요?", act: "질문 만들기, 인터뷰 질문 고르기", eval: "질문 보드, 질문 수준 루브릭" },
    { step: "L", subject: "사회", q: "동네 가게가 잘 되면 마을에 무엇이 좋아질까요?", act: "지역경제와 상생 개념 탐구", eval: "개념 설명하기" },
    { step: "H", subject: "창체", q: "에코마을 장터에서 가격은 어떻게 정해질까요?", act: "주민 장터 참여, 가격 조사", eval: "수행평가(관찰), 조사 기록지" },
    { step: "A", subject: "국어", q: "우리 가족은 동네 가게를 어떻게 이용할 수 있을까요?", act: "가족 장보기 계획 세우기(다산 편지 연계)", eval: "실천 기록장" },
    { step: "K", subject: "도덕", q: "장터에서 번 돈은 누구를 위해 써야 할까요?", act: "수익 나눔 결정, 일하는 이웃에게 감사 편지", eval: "자기성찰, 정·약·용 성장 기준" },
  ],
};

export function buildDemo() {
  const classId = "c-4-2";
  const now = new Date();
  const d = (daysAgo, h = 10) => { const t = new Date(now); t.setDate(t.getDate() - daysAgo); t.setHours(h, 0, 0, 0); return t.toISOString(); };

  const S0 = DEFAULT_SETTINGS;
  const all = { students: [], tx: [], deposits: [], loans: [] };
  let n = 1;
  const add = (o) => all.tx.push({ id: `t${n++}`, ...o });
  const tax = (g) => Math.floor((g * S0.incomeTax) / 100);

  // 학급 하나를 만들고 몇 주 동안의 거래를 흉내 냄
  function genClass(cid, grade, size, off) {
    const st = Array.from({ length: size }, (_, i) => ({
      id: `${cid}-s${i + 1}`, classId: cid, number: i + 1, nickname: NICK[(i + off) % NICK.length], pin: "0000",
      job: JOBS[(i + off) % JOBS.length][0], salary: JOBS[(i + off) % JOBS.length][1] + (grade >= 5 ? 50 : 0),
      credit: grade >= 5 ? [3, 4, 3, 5, 2, 3, 4][i % 7] : 3,
    }));
    all.students.push(...st);
    [40, 26, 12].forEach((ago) => st.forEach((s) => {
      add({ classId: cid, studentId: s.id, account: "wallet", amount: s.salary, kind: "월급", memo: `${s.job} 월급`, createdAt: d(ago, 13) });
      add({ classId: cid, studentId: s.id, account: "wallet", amount: -tax(s.salary), kind: "소득세", memo: `원천징수 ${S0.incomeTax}%`, createdAt: d(ago, 13) });
      add({ classId: cid, studentId: null, account: "tax", amount: tax(s.salary), kind: "소득세", memo: `${s.number}번 소득세`, createdAt: d(ago, 13) });
    }));
    st.forEach((s, i) => {
      if (i % 3 === 0) { add({ classId: cid, studentId: s.id, account: "wallet", amount: -200, kind: "저축", memo: "자유 저축으로", createdAt: d(10, 12) }); add({ classId: cid, studentId: s.id, account: "savings", amount: 200, kind: "저축", memo: "자유 저축", createdAt: d(10, 12) }); add({ classId: cid, studentId: s.id, account: "savings", amount: 2, kind: "이자", memo: "12주차 저축 이자", createdAt: d(3, 16) }); }
      if (i % 4 === 1) { add({ classId: cid, studentId: s.id, account: "wallet", amount: -50, kind: "나눔", memo: "학급 나눔 저금통", createdAt: d(6, 12) }); add({ classId: cid, studentId: null, account: "pot", amount: 50, kind: "나눔", memo: `${s.number}번 나눔`, createdAt: d(6, 12) }); }
      if (i % 5 === 2) { add({ classId: cid, studentId: s.id, account: "wallet", amount: -150, kind: "소비", memo: "다산 가게: 점심 음악 신청권", createdAt: d(8, 12) }); }
      if (i % 4 === 2) { // 정기예금
        const p = 300, wk = i % 8 === 2 ? 8 : 4, comp = grade >= S0.compoundFrom && i % 8 === 2;
        add({ classId: cid, studentId: s.id, account: "wallet", amount: -p, kind: "정기예금", memo: `${wk}주 ${comp ? "복리" : "단리"} 예금 가입`, createdAt: d(14, 12) });
        all.deposits.push({ id: `${cid}-d${i}`, classId: cid, studentId: s.id, principal: p, rate: S0.baseRate + 1, weeks: wk, left: wk - 2, compound: comp, accrued: comp ? 9 + 9 : 18, status: "active", openedWeek: S0.week - 2, createdAt: d(14, 12) });
      }
      if (grade >= S0.loanFrom && i % 6 === 3) { // 대출 (신용 3 이상만)
        add({ classId: cid, studentId: s.id, account: "wallet", amount: 400, kind: "대출", memo: "4주 대출", createdAt: d(9, 12) });
        all.loans.push({ id: `${cid}-l${i}`, classId: cid, studentId: s.id, principal: 400, owed: 400 + 16, rate: S0.baseRate + 2, weeks: 4, left: 3, status: "active", openedWeek: S0.week - 1, createdAt: d(9, 12) });
      }
    });
    return st;
  }
  const students = genClass(classId, 4, 24, 0);
  genClass("c-5-1", 5, 22, 6);
  genClass("c-6-3", 6, 25, 3);

  const qs = [
    ["우리 학교에서 모두가 같이 쓰는 물건은 몇 개나 될까?", "사실", "제", "S", 22, true],
    ["운동장 놀이기구는 누가 돈을 내서 샀을까?", "사실", "제", "I", 21, false],
    ["도서관 책은 왜 우리가 돈을 안 내고 빌릴 수 있을까?", "해석", "제", "I", 21, true],
    ["화장실 휴지가 자꾸 없어지면 누가 손해를 볼까?", "해석", "제", "I", 20, false],
    ["학교 예산이 100만 원뿐이면 무엇부터 고쳐야 공정할까?", "가치", "제", "I", 20, true],
    ["고장 난 정수기를 고치는 것과 새 공을 사는 것 중 무엇이 더 필요할까?", "가치", "제", "L", 18, false],
    ["우리 반이 공동자원을 아끼려면 어떤 약속을 정해야 할까?", "실천", "제", "I", 20, false],
    ["자치회에 개선 제안서를 내면 정말 바뀔까?", "해석", "제", "A", 9, false],
    ["교실 전기를 아끼면 그 돈은 어디에 쓰일까?", "해석", "제", "L", 16, false],
    ["모두가 쓰는 물건을 함부로 쓰는 친구에게 뭐라고 말해야 할까?", "실천", "제", "K", 7, false],
    ["급식실 선생님은 하루에 몇 명의 밥을 만드실까?", "사실", "제", "S", 23, false],
    ["체육관 불을 켜 두면 한 시간에 전기가 얼마나 들까?", "사실", "제", "L", 15, false],
    ["학교 물건은 주인이 없는 걸까, 모두가 주인일까?", "가치", "제", "K", 6, true],
    ["학급 나눔 저금통 돈을 어디에 쓰면 좋을까?", "실천", "제", "K", 5, false],
    ["1인 1역 월급은 왜 일마다 다를까?", "해석", "경", "I", 80, false],
    ["용돈을 다 쓰면 다음 주에는 어떻게 해야 할까?", "실천", "경", "A", 76, false],
    ["다른 반이랑 물건을 바꿀 때 값은 누가 정할까?", "해석", "세", "I", 55, false],
    ["더 많이 일한 사람이 더 많이 가져가는 게 공정할까?", "가치", "세", "K", 50, false],
    ["에코마을 장터에서는 가격을 어떻게 정할까?", "해석", "민", "I", 9, true],
    ["장터에서 번 돈은 누구를 위해 써야 할까?", "가치", "민", "I", 9, true],
    ["우리 동네에는 가게가 몇 개나 있을까?", "사실", "민", "S", 12, false],
    ["동네 빵집 사장님은 하루에 몇 시간 일하실까?", "사실", "민", "S", 11, false],
    ["큰 마트가 생기면 동네 가게는 어떻게 될까?", "해석", "민", "I", 10, true],
    ["같은 물건인데 가게마다 값이 다른 까닭은 무엇일까?", "해석", "민", "L", 7, false],
    ["싸게 사는 것과 동네 가게를 돕는 것 중 무엇이 더 중요할까?", "가치", "민", "I", 9, false],
    ["안 쓰는 물건을 장터에 내면 누구에게 좋을까?", "해석", "민", "L", 6, false],
    ["장터에서 물건을 팔 때 정직하게 설명해야 하는 까닭은?", "가치", "민", "K", 3, false],
    ["우리 반이 마을을 위해 할 수 있는 나눔은 무엇일까?", "실천", "민", "K", 2, true],
    ["가족과 동네 가게에서 장보기 계획을 세워 볼까?", "실천", "민", "A", 4, false],
    ["장터에 오시는 어르신들께 어떻게 도움을 드릴 수 있을까?", "실천", "민", "A", 1, false],
  ];
  const questions = qs.map(([text, qtype, stage, step, ago, picked], i) => ({
    id: `q${i + 1}`, classId, studentId: `${classId}-s${(i * 7) % 24 + 1}`, text, qtype, stage, step, picked, createdAt: d(ago, 9 + (i % 5)),
  }));

  const pr = [
    ["約", "학교", "점심 먹고 교실 불 끄기 당번을 했다.", 3],
    ["用", "학교", "학급 나눔 저금통에 50냥을 넣었다.", 3],
    ["正", "가정", "설거지 약속을 일주일 동안 지켰다. 돈은 받지 않았다.", 4],
    ["約", "가정", "용돈기입장에 이번 주 쓴 돈을 적었다. 간식을 두 번 참았다.", 5],
    ["用", "마을", "아파트 아나바다 장터에 안 읽는 책 3권을 냈다.", 2],
    ["正", "학교", "환경 지킴이 일을 빠지지 않고 했다.", 6],
    ["約", "학교", "색연필을 새로 사지 않고 친구와 나눠 썼다.", 8],
    ["正", "마을", "편의점 사장님을 인터뷰하고 감사 편지를 드렸다.", 1],
    ["用", "가정", "가족 경제 회의에서 이웃돕기 성금을 내자고 제안했다.", 9],
    ["約", "가정", "게임 아이템 결제 문자를 받고 부모님께 먼저 여쭤봤다.", 11],
  ];
  const practices = pr.map(([value, place, text, ago], i) => ({
    id: `p${i + 1}`, classId, studentId: `${classId}-s${(i * 5) % 24 + 1}`, value, place, text, createdAt: d(ago, 15),
  }));

  const ratings = [];
  students.forEach((s, i) => {
    ["正", "約", "用"].forEach((v, j) => {
      const r = (i * 7 + j * 13 + ((i * j) % 4) * 2) % 10;
      ratings.push({ classId, studentId: s.id, value: v, level: r < 3 ? 1 : r < 8 ? 2 : 3 });
    });
  });

  const units = [];
  for (let g = 1; g <= 6; g++) {
    ["경", "세", "제", "민"].forEach((st, j) => {
      const base = { id: `u-${g}-${st}`, grade: g, stage: st, title: UNIT_TITLES[g][j], status: "예시", standards: [], lessons: [], subjects: "", concepts: "", values: "", output: "", author: "" };
      if (g === 4 && st === "제") Object.assign(base, PUBLIC_GOODS, { status: "설계 완료" });
      if (g === 4 && st === "민") Object.assign(base, ECO_MAP);
      units.push(base);
    });
  }

  return {
    version: 8,
    classes: [
      { id: classId, grade: 4, classNo: 2, code: "HJ4-2", name: "4학년 2반", potGoal: 3000, potGoalName: "학급 공공재: 실내 보드게임 세트" },
      { id: "c-5-1", grade: 5, classNo: 1, code: "HJ5-1", name: "5학년 1반", potGoal: 4000, potGoalName: "학급 공공재: 교실 화분과 흙" },
      { id: "c-6-3", grade: 6, classNo: 3, code: "HJ6-3", name: "6학년 3반", potGoal: 5000, potGoalName: "학급 공공재: 체육 놀이 기구" },
    ],
    students: all.students, questions, practices, ratings, tx: all.tx, units,
    deposits: all.deposits, loans: all.loans,
    settings: { ...S0 },
    rateLog: [{ week: 1, rate: 1 }, { week: 5, rate: 2 }, { week: 9, rate: 3 }, { week: 11, rate: 2 }],
    settleLog: [],
    shop: [
      { id: "i1", name: "자리 고르기권(1주)", price: 400, history: [{ week: 1, price: 300 }, { week: 6, price: 350 }, { week: 10, price: 400 }] },
      { id: "i2", name: "점심 음악 신청권", price: 150, history: [{ week: 1, price: 120 }, { week: 8, price: 150 }] },
      { id: "i3", name: "체육 놀이 고르기권(학급 공동)", price: 600, history: [{ week: 1, price: 600 }] },
      { id: "i4", name: "학급 도서 먼저 빌리기", price: 100, history: [{ week: 1, price: 80 }, { week: 9, price: 100 }] },
      { id: "i5", name: "선생님과 점심 산책", price: 250, history: [{ week: 1, price: 200 }, { week: 7, price: 250 }] },
    ],
  };
}
