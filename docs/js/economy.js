// 학교 화폐(다산 은행)의 규칙. 시연 모드와 화면 미리보기가 함께 씁니다.
// Supabase 모드에서는 같은 규칙이 supabase/schema.sql 의 함수에 들어 있습니다.

export const DEFAULT_SETTINGS = {
  bankName: "다산 은행",
  baseRate: 2,        // 기준금리 (%/주) — 학교 은행 담당이 정함
  incomeTax: 10,      // 소득세율 (%) — 월급·수당에서 미리 떼는 원천징수
  depositWeeks: [2, 4, 8],
  compoundFrom: 5,    // 복리 예금이 열리는 학년
  loanFrom: 5,        // 대출·신용이 열리는 학년
  week: 12,           // 지금까지 결산한 주 수
};

// 기준금리에서 나머지 금리가 정해짐: 기준금리가 오르면 모두 함께 오름
export function rates(s) {
  const b = Number(s.baseRate) || 0;
  return {
    savings: Math.max(0, b - 1),   // 자유 저축(언제든 꺼냄)
    deposit: b + 1,                // 정기예금(만기까지 묶음) — 묶어 두는 대가로 더 줌
    loan: b + 2,                   // 대출 — 빌려주는 위험 때문에 예금보다 높음
  };
}

// 예금 만기 금액 미리보기
export function depositPreview(principal, ratePct, weeks, compound) {
  let acc = 0; const rows = [];
  for (let w = 1; w <= weeks; w++) {
    const base = compound ? principal + acc : principal;
    acc += Math.floor((base * ratePct) / 100);
    rows.push(principal + acc);
  }
  return { total: principal + acc, interest: acc, rows };
}

export const creditLimit = (credit) => Math.max(0, (credit - 2) * 300); // 신용 3=300, 4=600, 5=900냥

// 물가 지수: 기준 주 가격을 100으로 보고 지금 가격의 평균
export function priceIndex(items) {
  const xs = items.filter((i) => i.history?.length);
  if (!xs.length) return 100;
  const r = xs.reduce((a, i) => a + i.price / i.history[0].price, 0) / xs.length;
  return Math.round(r * 1000) / 10;
}

export const net = (gross, taxPct) => gross - Math.floor((gross * taxPct) / 100);
