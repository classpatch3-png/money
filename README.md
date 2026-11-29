# 경세제민 장부

전주화정초등학교 경제(노동)·금융교육 연구학교(2027–2028)용 웹프로그램입니다.
「S.I.L.H.A.K. 수업모델로 다산 정·약·용이 자라는 경·세·제·민(經世濟民) 학교 만들기」에 맞춰 만들었습니다.

| 교사 화면 | 학생 화면 (3~6학년) |
|---|---|
| 이번 단계 한눈에 (질문 유형 비율, 실천 기록, 나눔 저금통) | 내 질문 노트 (사실·해석·가치·실천 고르기) |
| 질문 보드 (탐구 질문 고르기 = 選 도장, 유형 옮기기) | 우리 반 질문 보드 (번호만 보임) |
| 정·약·용 실천·성장 (씨앗·새싹·열매 평가, 합산 안 함) | 정·약·용 실천 기록장 |
| 학급 화폐 장부 (월급·수당 지급과 원천징수, 주간 결산) | 다산 은행 (통장·정기예금·대출과 신용·다산 가게) |
| 다산 은행(학교) (기준금리, 세율, 통화량, 물가, 학교 전체 결산) | 경제 개념 카드 (학년에 따라 열림) |
| 단원 설계 지도 (1~6학년 × 경·세·제·민 24단원, 고치기·인쇄) | |
| 수업 도구함 (다산 편지, 수업 관찰 체크리스트, 단계별 평가) | |

## 학교 화폐(다산 은행) 규칙

| 항목 | 규칙 |
|---|---|
| 지급 | 교사만 화폐를 만듭니다. 월급(1인 1역)·수당(공동 과제)은 소득세를 먼저 떼고(원천징수) 지갑으로. 세금은 학급 공공재 기금으로 |
| 금리 | 학교 은행 담당이 기준금리를 정함 → 자유 저축 = 기준−1, 정기예금 = 기준+1, 대출 = 기준+2 (%/주) |
| 주간 결산 | 교사가 누를 때 1주가 지나감: 저축 이자, 예금 이자·만기, 대출 이자·연체 처리 |
| 정기예금 | 2·4·8주, 가입할 때 금리로 고정. 만기 전 해지하면 원금만 |
| 복리 | 5학년부터 (학교 은행에서 바꿀 수 있음) |
| 대출·신용 | 5학년부터. 신용 1~5, 빌릴 수 있는 돈 = (신용−2)×300냥. 기간 안에 다 갚으면 +1, 연체 −1 |
| 다산 가게·물가 | 학교 은행이 값을 바꾸면 물가 지수(1주차=100)가 움직임 |
| 보상하지 않는 것 | 줄 서기·숙제 같은 기본 생활 규칙은 화폐로 보상하지 않음 |

개념 범위는 초등 금융교육 4영역(돈과 소득, 소비와 지출, 저축과 투자, 신용과 금융 안전)에 세금과 공공을 더했고, 초등학생에게 어려운 신용·대출은 5학년부터 열리게 했습니다. 근거 논문은 앱의 ‘경제 개념 카드’ 아래에 있습니다.

## 1. 바로 시연하기 (설정 없음)

`docs/js/config.js`의 두 값이 비어 있으면 **시연 모드**로 실행됩니다.
예시 학급 4학년 2반(24명) 자료가 들어 있고, 고친 내용은 그 브라우저에만 저장됩니다.

- 교사: “교사로 들어가기”
- 학생: 학급 코드 `HJ4-2`(4학년)·`HJ5-1`(5학년)·`HJ6-3`(6학년), 비밀번호 `0000`
- 교사 화면 왼쪽 위에서 학급을 바꿀 수 있습니다(시연용 3개 학급).
- 왼쪽 아래 “예시 데이터 되돌리기”로 처음 상태로 돌아갑니다.

> Supabase를 연결한 뒤에도 주소 끝에 `?demo`를 붙이면(예: `https://아이디.github.io/저장소이름/?demo`) 예시 데이터로 시연할 수 있습니다.

## 2. GitHub Pages로 올리기

1. GitHub 저장소에 이 폴더의 파일을 **폴더 구조 그대로** 올립니다. (맨 위에 `docs/`, `supabase/`, `README.md`가 보여야 함)
2. 저장소 Settings → Pages → Build and deployment
   - Source: **Deploy from a branch**
   - Branch: **main**, 폴더: **/docs** → Save
3. 1~2분 뒤 `https://아이디.github.io/저장소이름/` 주소가 생깁니다.

무료 GitHub Pages는 **공개 저장소**에서만 됩니다. 이 코드에는 비밀 키가 없습니다(Supabase publishable 키는 원래 공개용).
나중에 Cloudflare로 옮길 때는 같은 저장소를 연결하면 됩니다(`wrangler.jsonc`가 `docs` 폴더를 가리킴).

## (선택) GitHub → Cloudflare 올리기

1. GitHub에서 새 저장소(예: `gyeongse`)를 만들고, 이 폴더의 파일을 **폴더 구조 그대로** 올립니다.
   (`docs/`, `supabase/`, `wrangler.jsonc`, `README.md`가 저장소 맨 위에 보여야 합니다.)
2. Cloudflare 대시보드 → Workers & Pages → Create application → GitHub → 저장소 선택.
3. 프로젝트 이름은 `gyeongse`(wrangler.jsonc의 name과 같아야 함), Build command는 비우고,
   Deploy command는 `npx wrangler deploy` 그대로 두고 Save and Deploy.
4. `https://gyeongse.<계정이름>.workers.dev` 주소가 생깁니다.

GitHub에 파일을 바꿔 올리면 Cloudflare가 자동으로 다시 배포합니다. 인터넷에는 `docs` 폴더만 올라갑니다.

## 3. Supabase 연결하기 (실제 운영)

1. Supabase에서 New project 생성(Region: Northeast Asia (Seoul)).
2. SQL Editor → New query → `supabase/schema.sql` 전체를 붙여 넣고 Run.
3. Authentication → Sign In / Providers → Email 켜기.
   선생님만 쓰므로 Authentication → Settings에서 “Allow new users to sign up”은 선생님 가입이 끝난 뒤 끄는 것을 권합니다.
4. Project Settings → API에서 `Project URL`과 publishable(anon) 키를 복사해 `docs/js/config.js`에 넣고 GitHub에 다시 올립니다.
   Authentication → URL Configuration → Site URL에 Cloudflare 주소를 넣어야 가입 확인 메일 링크가 제대로 열립니다.
5. 사이트에서 선생님이 “처음 가입” → 로그인 → **학급 만들기**(학년·반·학생 수·학급 코드).
   이때 학생별 4자리 비밀번호가 한 번만 나오니 인쇄해서 나눠 주세요.
6. 학교 은행 담당 교사 지정: Authentication → Users 에서 담당 선생님의 UID를 복사하고 SQL Editor에서
   `insert into school_admins values ('그 UID');` 실행. 담당 교사만 기준금리·세율·가게 값을 바꾸고 학교 전체 결산을 할 수 있습니다.

### 보안 구조
- 교사: Supabase 이메일 로그인. RLS로 **자기 학급 자료만** 읽고 씁니다.
- 학생: 이메일 없이 학급 코드·번호·비밀번호. 표에 직접 접근하지 못하고 `s_` 로 시작하는 서버 함수로만 읽고 씁니다.
  비밀번호는 bcrypt 해시로 저장되며 교사에게도 보이지 않습니다.
- 학생은 다른 친구의 통장 잔액을 볼 수 없고, 자기 지갑보다 많이 옮길 수 없습니다(서버에서 확인).
- 이름·연락처 등 개인정보는 저장하지 않습니다(번호와 별명만).
- `anon` 키는 공개되어도 되는 키입니다. `service_role` 키는 절대 넣지 마세요.

## 파일 구성

```
wrangler.jsonc             Cloudflare 배포 설정
docs/index.html          화면 틀
docs/css/style.css       디자인 (학교 장부·결재 서류 스타일)
docs/js/config.js        Supabase 주소·키 (비우면 시연 모드)
docs/js/app.js           화면과 동작
docs/js/store.js         데이터 계층 (시연 localStorage ↔ Supabase)
docs/js/domain.js        경·세·제·민, S·I·L·H·A·K, 정·약·용, 경제 개념 카드
docs/js/economy.js       다산 은행 규칙(금리, 예금 미리보기, 신용 한도, 물가 지수)
docs/js/demo-data.js     시연용 예시 자료
supabase/schema.sql        표, 권한(RLS), 학생용 함수, 단원 24칸
```

계획서 문구(중심 질문, 성장 기준, 관찰 체크리스트 등)를 바꾸려면 `docs/js/domain.js`만 고치면 됩니다.
