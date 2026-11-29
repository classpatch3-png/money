-- 경세제민 장부 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor → New query 에 전부 붙여 넣고 Run.
-- 교사: 이메일 로그인 + RLS(자기 학급만)
-- 학생: 이메일 없이 학급코드·번호·PIN → 아래 s_* 함수로만 접근

create extension if not exists pgcrypto;

-- ---------- 표 ----------
create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  grade int not null check (grade between 1 and 6),
  class_no int not null,
  code text not null unique,
  name text not null,
  pot_goal int not null default 3000,
  pot_goal_name text not null default '학급 공공재',
  created_at timestamptz not null default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  number int not null,
  nickname text not null default '',
  pin_hash text not null,
  job text default '',
  salary int not null default 200,
  credit int not null default 3 check (credit between 1 and 5),
  unique (class_id, number)
);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid references students(id) on delete set null,
  text text not null check (char_length(text) <= 200),
  qtype text not null check (qtype in ('사실','해석','가치','실천')),
  stage text not null check (stage in ('경','세','제','민')),
  step text not null check (step in ('S','I','L','H','A','K')),
  picked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists practices (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  value text not null check (value in ('正','約','用')),
  place text not null check (place in ('학교','가정','마을')),
  text text not null check (char_length(text) <= 200),
  created_at timestamptz not null default now()
);

create table if not exists ratings (
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  value text not null check (value in ('正','約','用')),
  level int not null check (level between 1 and 3),
  updated_at timestamptz not null default now(),
  primary key (student_id, value)
);

-- 거래: account = wallet(지갑) | savings(자유 저축) | pot(학급 나눔 저금통) | tax(학급 공공재 기금=세금) — pot·tax는 student_id 비움
create table if not exists tx (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  account text not null check (account in ('wallet','savings','pot','tax')),
  amount int not null,
  kind text not null,
  memo text default '',
  created_at timestamptz not null default now()
);

-- 단원 설계안: 학교 전체 교사가 함께 보고 고침
create table if not exists units (
  id text primary key,
  grade int not null,
  stage text not null,
  title text not null,
  status text not null default '예시',
  author text default '',
  body jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- 예전 버전 스키마를 이미 실행했다면 아래 두 줄이 새 칸·규칙을 더해 줍니다
alter table students add column if not exists credit int not null default 3 check (credit between 1 and 5);
alter table tx drop constraint if exists tx_account_check;
alter table tx add constraint tx_account_check check (account in ('wallet','savings','pot','tax'));

-- ---------- RLS ----------
alter table classes enable row level security;
alter table students enable row level security;
alter table questions enable row level security;
alter table practices enable row level security;
alter table ratings enable row level security;
alter table tx enable row level security;
alter table units enable row level security;

create or replace function is_my_class(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where id = cid and teacher_id = auth.uid());
$$;

drop policy if exists t_classes on classes;
create policy t_classes on classes for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
do $$ declare t text; begin
  foreach t in array array['students','questions','practices','ratings','tx'] loop
    execute format('drop policy if exists t_%1$s on %1$s', t);
    execute format('create policy t_%1$s on %1$s for all using (is_my_class(class_id)) with check (is_my_class(class_id))', t);
  end loop;
end $$;
drop policy if exists t_units on units;
create policy t_units on units for all to authenticated using (true) with check (true);

-- 학생 PIN 해시는 교사에게도 내려보내지 않음 (열 단위 권한)
revoke all on students from anon, authenticated;
grant select (id, class_id, number, nickname, job, salary, credit) on students to authenticated;
grant update (nickname, job, salary) on students to authenticated;
grant delete on students to authenticated;

-- ---------- 교사: 학급 만들기 (학생 n명과 PIN 생성, PIN은 이때 한 번만 보여 줌) ----------
create or replace function t_create_class(p_grade int, p_class_no int, p_code text, p_count int)
returns table(number int, pin text)
language plpgsql security definer set search_path = public as $$
declare cid uuid; i int; p text;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  insert into classes(teacher_id, grade, class_no, code, name)
  values (auth.uid(), p_grade, p_class_no, upper(p_code), p_grade || '학년 ' || p_class_no || '반')
  returning id into cid;
  for i in 1..p_count loop
    p := lpad((floor(random() * 10000))::int::text, 4, '0');
    insert into students(class_id, number, nickname, pin_hash) values (cid, i, '', crypt(p, gen_salt('bf')));
    number := i; pin := p; return next;
  end loop;
end $$;

-- ---------- 학생 함수 ----------
create or replace function s_me(p_code text, p_number int, p_pin text)
returns students language plpgsql stable security definer set search_path = public as $$
declare s students;
begin
  select st.* into s from students st join classes c on c.id = st.class_id
   where c.code = upper(p_code) and st.number = p_number and st.pin_hash = crypt(p_pin, st.pin_hash);
  if s.id is null then raise exception '학급 코드, 번호, 비밀번호를 확인하세요'; end if;
  return s;
end $$;

create or replace function s_login(p_code text, p_number int, p_pin text)
returns table(class_id uuid, student_id uuid, number int, nickname text)
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select s.class_id, s.id, s.number, s.nickname; end $$;

create or replace function s_class(p_code text, p_number int, p_pin text)
returns setof classes language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select * from classes where id = s.class_id; end $$;

create or replace function s_students(p_code text, p_number int, p_pin text)
returns table(id uuid, class_id uuid, number int, nickname text, job text, salary int, credit int)
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select st.id, st.class_id, st.number, st.nickname, st.job, st.salary, st.credit from students st where st.class_id = s.class_id order by st.number; end $$;

create or replace function s_questions(p_code text, p_number int, p_pin text)
returns setof questions language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select * from questions where class_id = s.class_id order by created_at desc; end $$;

create or replace function s_add_question(p_code text, p_number int, p_pin text, p_text text, p_qtype text, p_stage text, p_step text)
returns void language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  insert into questions(class_id, student_id, text, qtype, stage, step) values (s.class_id, s.id, p_text, p_qtype, p_stage, p_step); end $$;

create or replace function s_practices(p_code text, p_number int, p_pin text)
returns setof practices language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select * from practices where student_id = s.id order by created_at desc; end $$;

create or replace function s_add_practice(p_code text, p_number int, p_pin text, p_value text, p_place text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  insert into practices(class_id, student_id, value, place, text) values (s.class_id, s.id, p_value, p_place, p_text); end $$;

create or replace function s_ratings(p_code text, p_number int, p_pin text)
returns setof ratings language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select * from ratings where student_id = s.id; end $$;

-- 학생은 자기 거래 + 학급 저금통만 봄 (다른 친구 잔액은 볼 수 없음)
create or replace function s_tx(p_code text, p_number int, p_pin text)
returns setof tx language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin);
  return query select * from tx where class_id = s.class_id and (student_id = s.id or account in ('pot','tax')) order by created_at desc; end $$;

-- 저축(지갑→저축통장), 나눔(지갑→학급 저금통). 잔액 부족이면 거절
create or replace function s_transfer(p_code text, p_number int, p_pin text, p_kind text, p_amount int)
returns void language plpgsql security definer set search_path = public as $$
declare s students; w int;
begin
  s := s_me(p_code, p_number, p_pin);
  if p_amount <= 0 then raise exception '1냥 이상 옮길 수 있어요'; end if;
  select coalesce(sum(amount),0) into w from tx where student_id = s.id and account = 'wallet';
  if w < p_amount then raise exception '지갑에 있는 것보다 많이 옮길 수 없어요'; end if;
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', -p_amount, p_kind, case when p_kind = '저축' then '저축 통장으로' else '학급 나눔 저금통' end);
  if p_kind = '저축' then
    insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'savings', p_amount, '저축', '저축');
  elsif p_kind = '나눔' then
    insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, null, 'pot', p_amount, '나눔', s.number || '번 나눔');
  else raise exception '알 수 없는 거래'; end if;
end $$;

grant execute on function s_login, s_class, s_students, s_questions, s_add_question, s_practices, s_add_practice, s_ratings, s_tx, s_transfer to anon, authenticated;
grant execute on function t_create_class to authenticated;
revoke execute on function s_me from public, anon, authenticated;

-- ---------- 단원 24칸 기본값 ----------
insert into units(id, grade, stage, title) values
('u-1-경',1,'경','갖고 싶은 것, 필요한 것'),('u-1-세',1,'세','바꿔 쓰면 좋아요'),('u-1-제',1,'제','모두의 물건 아껴 쓰기'),('u-1-민',1,'민','고마운 동네 가게'),
('u-2-경',2,'경','우리 반 가게 놀이'),('u-2-세',2,'세','함께 만들고 나눠요'),('u-2-제',2,'제','학교에서 일하는 고마운 분들'),('u-2-민',2,'민','우리 동네 사람들의 일'),
('u-3-경',3,'경','내 용돈 설계사'),('u-3-세',3,'세','학년 생산·교환 프로젝트'),('u-3-제',3,'제','학교 물건의 값'),('u-3-민',3,'민','우리 동네 시장 탐험'),
('u-4-경',4,'경','똑똑한 소비자'),('u-4-세',4,'세','학급 간 거래와 협력'),('u-4-제',4,'제','우리 학교 공공재 탐험대'),('u-4-민',4,'민','에코마을 가게 지도'),
('u-5-경',5,'경','1인 1역 월급날'),('u-5-세',5,'세','공정한 일터 만들기'),('u-5-제',5,'제','금융사기로부터 우리 학교 지키기'),('u-5-민',5,'민','에코마을에서 일하는 사람들'),
('u-6-경',6,'경','나의 금융 생활 설계'),('u-6-세',6,'세','학년 협동조합'),('u-6-제',6,'제','세금은 어디로 갈까'),('u-6-민',6,'민','에코마을 상생 장터')
on conflict (id) do nothing;

update units set status='설계 완료', author='4학년 전학공', body='{"subjects": "사회, 국어, 수학, 도덕", "concepts": "공공재, 공공서비스, 희소성, 공공의 이익, 책임", "values": "約 아껴 쓰기, 用 이롭게 쓰기", "output": "우리 학교 공동자원 탐험 지도, 학교 공동자원 개선 제안서", "standards": ["[4경제-제01] 학교 공공자원의 개념과 가치를 이해하고 공공의 이익을 위한 공동자원의 필요성을 설명한다.", "[4경제-제02] 학교 공동자원의 이용 및 관리 과정에서 발생하는 경제 문제를 발견하고 다양한 자료를 활용하여 해결 방안을 탐색한다.", "[4경제-제03] 자원의 희소성을 이해하고 공동체의 이익을 고려하여 합리적인 경제적 의사결정을 한다.", "[4경제-제04] 공공자원의 공정한 이용과 효율적인 관리의 중요성을 인식하고 책임 있는 경제생활을 실천한다."], "lessons": [{"step": "S", "subject": "사회", "q": "우리 학교에는 모두가 사용하는 시설과 물품이 무엇이 있을까요?", "act": "우리 학교 공동자원 탐험지도 만들기", "eval": "관찰 체크리스트"}, {"step": "I", "subject": "국어", "q": "학교의 공동자원을 이용하면서 어떤 문제가 발생할까요?", "act": "공동시설 관리 문제 발견하고 탐구 질문 선정하기", "eval": "질문 보드, 질문 수준 루브릭"}, {"step": "L", "subject": "사회", "q": "학교의 공동시설은 어떻게 마련되고 관리될까요?", "act": "공공재와 공공서비스의 기초 개념 이해하고 경제적 가치 탐구하기", "eval": "형성평가, 개념 설명하기"}, {"step": "H", "subject": "수학", "q": "한정된 예산으로 학교의 공동시설을 어떻게 개선할 수 있을까요?", "act": "의견 조사를 표와 막대그래프로 나타내고 100만 원 예산 편성하기", "eval": "수행평가(관찰), 예산 편성 계획서"}, {"step": "A", "subject": "국어", "q": "모두가 편리하게 학교의 공동자원을 이용하려면 어떻게 해야 할까요?", "act": "학교 공동자원 개선 제안서 작성하고 자치회에 제안하기", "eval": "산출물 평가, 자치회 피드백"}, {"step": "K", "subject": "도덕", "q": "모두를 위한 경제생활을 실천하기 위해 우리는 무엇을 할 수 있을까요?", "act": "정·약·용 실천 약속 및 자기 성찰하기", "eval": "자기성찰 평가, 정·약·용 성장 기준"}]}'::jsonb where id='u-4-제' and body = '{}'::jsonb;


-- =====================================================================
-- 학교 화폐: 다산 은행 (기준금리, 예금, 대출·신용, 원천징수, 가게·물가, 주간 결산)
-- 규칙은 js/economy.js 와 같습니다.
-- =====================================================================

create table if not exists school_admins (user_id uuid primary key references auth.users(id) on delete cascade);
-- 학교 은행 담당 교사 지정: 가입 후 Authentication → Users 에서 UID를 복사해
--   insert into school_admins values ('그 UID');

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from school_admins where user_id = auth.uid());
$$;

create table if not exists school_settings (
  id int primary key default 1 check (id = 1),
  bank_name text not null default '다산 은행',
  base_rate int not null default 2,
  income_tax int not null default 10,
  deposit_weeks int[] not null default '{2,4,8}',
  compound_from int not null default 5,
  loan_from int not null default 5,
  week int not null default 1
);
insert into school_settings(id) values (1) on conflict do nothing;

create table if not exists rate_log (week int not null, rate int not null, at timestamptz not null default now());
insert into rate_log(week, rate) select 1, 2 where not exists (select 1 from rate_log);

create table if not exists deposits (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  principal int not null check (principal > 0),
  rate int not null, weeks int not null, left_weeks int not null,
  compound boolean not null default false,
  accrued int not null default 0,
  status text not null default 'active' check (status in ('active','done','broken')),
  opened_week int not null, created_at timestamptz not null default now()
);
create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  principal int not null check (principal > 0),
  owed int not null, rate int not null, weeks int not null, left_weeks int not null,
  status text not null default 'active' check (status in ('active','overdue','repaid')),
  opened_week int not null, created_at timestamptz not null default now()
);
create table if not exists shop_items (
  id uuid primary key default gen_random_uuid(),
  name text not null, price int not null check (price > 0),
  history jsonb not null default '[]'
);
create table if not exists settle_log (
  week int not null, at timestamptz not null default now(), class_ids uuid[],
  savings int, deposit int, matured int, loan_interest int, overdue int
);

alter table school_admins enable row level security;
alter table school_settings enable row level security;
alter table rate_log enable row level security;
alter table deposits enable row level security;
alter table loans enable row level security;
alter table shop_items enable row level security;
alter table settle_log enable row level security;

drop policy if exists r_settings on school_settings; create policy r_settings on school_settings for select to authenticated using (true);
drop policy if exists r_rate on rate_log; create policy r_rate on rate_log for select to authenticated using (true);
drop policy if exists r_shop on shop_items; create policy r_shop on shop_items for select to authenticated using (true);
drop policy if exists d_shop on shop_items; create policy d_shop on shop_items for delete to authenticated using (is_admin());
drop policy if exists r_settle on settle_log; create policy r_settle on settle_log for select to authenticated using (true);
drop policy if exists r_admins on school_admins; create policy r_admins on school_admins for select to authenticated using (user_id = auth.uid());
drop policy if exists t_deposits on deposits; create policy t_deposits on deposits for select using (is_my_class(class_id) or is_admin());
drop policy if exists t_loans on loans; create policy t_loans on loans for select using (is_my_class(class_id) or is_admin());

-- 금리: 기준금리에서 정해짐 (저축 = 기준-1, 예금 = 기준+1, 대출 = 기준+2)
create or replace function bank_rate(kind text) returns int language sql stable security definer set search_path = public as $$
  select case kind when 'savings' then greatest(base_rate - 1, 0) when 'deposit' then base_rate + 1 else base_rate + 2 end from school_settings where id = 1;
$$;
create or replace function wallet_of(sid uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from tx where student_id = sid and account = 'wallet';
$$;
create or replace function grade_of(sid uuid) returns int language sql stable security definer set search_path = public as $$
  select c.grade from students s join classes c on c.id = s.class_id where s.id = sid;
$$;

-- ----- 교사 -----
create or replace function t_save_settings(p_base_rate int, p_income_tax int, p_compound_from int, p_loan_from int)
returns void language plpgsql security definer set search_path = public as $$
declare old int; w int;
begin
  if not is_admin() then raise exception '학교 은행 담당 교사만 바꿀 수 있어요'; end if;
  select base_rate, week into old, w from school_settings where id = 1;
  update school_settings set base_rate = p_base_rate, income_tax = p_income_tax, compound_from = p_compound_from, loan_from = p_loan_from where id = 1;
  if old <> p_base_rate then insert into rate_log(week, rate) values (w, p_base_rate); end if;
end $$;

create or replace function t_save_item(p_id uuid, p_name text, p_price int)
returns void language plpgsql security definer set search_path = public as $$
declare w int; cur shop_items;
begin
  if not is_admin() then raise exception '학교 은행 담당 교사만 바꿀 수 있어요'; end if;
  select week into w from school_settings where id = 1;
  if p_id is null then
    insert into shop_items(name, price, history) values (p_name, p_price, jsonb_build_array(jsonb_build_object('week', w, 'price', p_price)));
  else
    select * into cur from shop_items where id = p_id;
    update shop_items set name = p_name, price = p_price,
      history = case when cur.price <> p_price then history || jsonb_build_array(jsonb_build_object('week', w, 'price', p_price)) else history end
    where id = p_id;
  end if;
end $$;

-- 지급: 월급·수당은 소득세를 떼고(원천징수) 지갑에, 세금은 학급 공공재 기금(tax)으로
create or replace function t_pay(p_class uuid, p_students uuid[], p_amount int, p_kind text, p_memo text, p_taxed boolean)
returns void language plpgsql security definer set search_path = public as $$
declare sid uuid; rate int; tax int; num int;
begin
  if not (is_my_class(p_class) or is_admin()) then raise exception '내 학급만 지급할 수 있어요'; end if;
  if p_amount <= 0 or p_amount > 10000 then raise exception '금액을 확인하세요'; end if;
  select case when p_taxed then income_tax else 0 end into rate from school_settings where id = 1;
  foreach sid in array p_students loop
    select number into num from students where id = sid and class_id = p_class;
    if num is null then continue; end if;
    tax := floor(p_amount * rate / 100.0);
    insert into tx(class_id, student_id, account, amount, kind, memo) values (p_class, sid, 'wallet', p_amount, p_kind, p_memo);
    if tax > 0 then
      insert into tx(class_id, student_id, account, amount, kind, memo) values (p_class, sid, 'wallet', -tax, '소득세', '원천징수 ' || rate || '%');
      insert into tx(class_id, student_id, account, amount, kind, memo) values (p_class, null, 'tax', tax, '소득세', num || '번 소득세');
    end if;
  end loop;
end $$;

-- 주간 결산
create or replace function t_settle(p_classes uuid[])
returns table(savings int, deposit int, matured int, loan_interest int, overdue int)
language plpgsql security definer set search_path = public as $$
declare cid uuid; r record; i int; w int; rs int;
  o_s int := 0; o_d int := 0; o_m int := 0; o_l int := 0; o_o int := 0;
begin
  foreach cid in array p_classes loop
    if not (is_my_class(cid) or is_admin()) then raise exception '내 학급만 결산할 수 있어요'; end if;
  end loop;
  update school_settings set week = week + 1 where id = 1 returning week into w;
  rs := bank_rate('savings');
  foreach cid in array p_classes loop
    for r in select student_id, sum(amount)::int b from tx where class_id = cid and account = 'savings' and student_id is not null group by student_id loop
      i := floor(r.b * rs / 100.0);
      if i > 0 then insert into tx(class_id, student_id, account, amount, kind, memo) values (cid, r.student_id, 'savings', i, '이자', w || '주차 자유 저축 이자 (주 ' || rs || '%)'); o_s := o_s + i; end if;
    end loop;
    for r in select * from deposits where class_id = cid and status = 'active' loop
      i := floor((case when r.compound then r.principal + r.accrued else r.principal end) * r.rate / 100.0);
      update deposits set accrued = accrued + i, left_weeks = left_weeks - 1 where id = r.id; o_d := o_d + i;
      if r.left_weeks - 1 <= 0 then
        update deposits set status = 'done' where id = r.id;
        insert into tx(class_id, student_id, account, amount, kind, memo) values (cid, r.student_id, 'wallet', r.principal + r.accrued + i, '예금 만기', '원금 ' || r.principal || ' + 이자 ' || (r.accrued + i));
        o_m := o_m + 1;
      end if;
    end loop;
    for r in select * from loans where class_id = cid and status <> 'repaid' loop
      i := ceil(r.owed * r.rate / 100.0);
      update loans set owed = owed + i, left_weeks = left_weeks - 1 where id = r.id; o_l := o_l + i;
      if r.left_weeks - 1 < 0 and r.status = 'active' then
        update loans set status = 'overdue' where id = r.id;
        update students set credit = greatest(1, credit - 1) where id = r.student_id; o_o := o_o + 1;
      end if;
    end loop;
  end loop;
  insert into settle_log(week, class_ids, savings, deposit, matured, loan_interest, overdue) values (w, p_classes, o_s, o_d, o_m, o_l, o_o);
  return query select o_s, o_d, o_m, o_l, o_o;
end $$;

-- 학교 전체(담당) 또는 내 학급 요약
create or replace function t_school_summary()
returns table(id uuid, grade int, class_no int, code text, name text, pot_goal int, pot_goal_name text, n int, issued int, wallet int, savings int, deposits int, loans int, tax int, pot int)
language sql stable security definer set search_path = public as $$
  select c.id, c.grade, c.class_no, c.code, c.name, c.pot_goal, c.pot_goal_name,
    (select count(*)::int from students s where s.class_id = c.id),
    (select coalesce(sum(amount),0)::int from tx where class_id = c.id and amount > 0 and kind in ('월급','수당','예금 만기','이자')),
    (select coalesce(sum(amount),0)::int from tx where class_id = c.id and account = 'wallet'),
    (select coalesce(sum(amount),0)::int from tx where class_id = c.id and account = 'savings'),
    (select coalesce(sum(principal),0)::int from deposits d where d.class_id = c.id and status = 'active'),
    (select coalesce(sum(owed),0)::int from loans l where l.class_id = c.id and status <> 'repaid'),
    (select coalesce(sum(amount),0)::int from tx where class_id = c.id and account = 'tax'),
    (select coalesce(sum(amount),0)::int from tx where class_id = c.id and account = 'pot')
  from classes c where is_admin() or c.teacher_id = auth.uid() order by c.grade, c.class_no;
$$;

-- ----- 학생 -----
create or replace function s_settings(p_code text, p_number int, p_pin text) returns setof school_settings
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin); return query select * from school_settings where id = 1; end $$;

create or replace function s_shop(p_code text, p_number int, p_pin text) returns setof shop_items
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin); return query select * from shop_items order by name; end $$;

create or replace function s_deposits(p_code text, p_number int, p_pin text) returns setof deposits
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin); return query select * from deposits where student_id = s.id order by created_at desc; end $$;

create or replace function s_loans(p_code text, p_number int, p_pin text) returns setof loans
language plpgsql security definer set search_path = public as $$
declare s students; begin s := s_me(p_code, p_number, p_pin); return query select * from loans where student_id = s.id order by created_at desc; end $$;

create or replace function s_move_savings(p_code text, p_number int, p_pin text, p_amount int, p_dir text)
returns void language plpgsql security definer set search_path = public as $$
declare s students; sav int;
begin
  s := s_me(p_code, p_number, p_pin);
  if p_amount <= 0 then raise exception '1냥 이상이어야 해요'; end if;
  select coalesce(sum(amount),0) into sav from tx where student_id = s.id and account = 'savings';
  if p_dir = 'in' and p_amount > wallet_of(s.id) then raise exception '지갑에 있는 것보다 많이 옮길 수 없어요'; end if;
  if p_dir = 'out' and p_amount > sav then raise exception '저축에 있는 것보다 많이 꺼낼 수 없어요'; end if;
  if p_dir not in ('in','out') then raise exception '알 수 없는 방향'; end if;
  insert into tx(class_id, student_id, account, amount, kind, memo) values
    (s.class_id, s.id, 'wallet', case when p_dir = 'in' then -p_amount else p_amount end, case when p_dir = 'in' then '저축' else '저축 꺼내기' end, ''),
    (s.class_id, s.id, 'savings', case when p_dir = 'in' then p_amount else -p_amount end, case when p_dir = 'in' then '저축' else '저축 꺼내기' end, '');
end $$;

create or replace function s_open_deposit(p_code text, p_number int, p_pin text, p_amount int, p_weeks int, p_compound boolean)
returns void language plpgsql security definer set search_path = public as $$
declare s students; st school_settings; r int;
begin
  s := s_me(p_code, p_number, p_pin);
  select * into st from school_settings where id = 1;
  if p_amount <= 0 or p_amount > wallet_of(s.id) then raise exception '지갑에 있는 만큼만 예금할 수 있어요'; end if;
  if not (p_weeks = any(st.deposit_weeks)) then raise exception '예금 기간을 확인하세요'; end if;
  if p_compound and grade_of(s.id) < st.compound_from then raise exception '복리 예금은 %학년부터예요', st.compound_from; end if;
  r := bank_rate('deposit');
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', -p_amount, '정기예금', p_weeks || '주 ' || case when p_compound then '복리' else '단리' end || ' 예금 가입 (주 ' || r || '%)');
  insert into deposits(class_id, student_id, principal, rate, weeks, left_weeks, compound, opened_week) values (s.class_id, s.id, p_amount, r, p_weeks, p_weeks, p_compound, st.week);
end $$;

create or replace function s_break_deposit(p_code text, p_number int, p_pin text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s students; d deposits;
begin
  s := s_me(p_code, p_number, p_pin);
  select * into d from deposits where id = p_id and student_id = s.id and status = 'active';
  if d.id is null then raise exception '해지할 수 있는 예금이 아니에요'; end if;
  update deposits set status = 'broken' where id = d.id;
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', d.principal, '중도 해지', '이자 ' || d.accrued || '냥 포기');
end $$;

create or replace function s_buy(p_code text, p_number int, p_pin text, p_item uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s students; it shop_items;
begin
  s := s_me(p_code, p_number, p_pin);
  select * into it from shop_items where id = p_item;
  if it.id is null then raise exception '없는 물건이에요'; end if;
  if it.price > wallet_of(s.id) then raise exception '지갑에 돈이 모자라요'; end if;
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', -it.price, '소비', '다산 가게: ' || it.name);
end $$;

create or replace function s_borrow(p_code text, p_number int, p_pin text, p_amount int, p_weeks int)
returns void language plpgsql security definer set search_path = public as $$
declare s students; st school_settings; r int;
begin
  s := s_me(p_code, p_number, p_pin);
  select * into st from school_settings where id = 1;
  if grade_of(s.id) < st.loan_from then raise exception '대출은 %학년부터예요', st.loan_from; end if;
  if exists (select 1 from loans where student_id = s.id and status <> 'repaid') then raise exception '갚지 않은 대출이 있으면 더 빌릴 수 없어요'; end if;
  if p_amount <= 0 or p_amount > greatest(0, (s.credit - 2) * 300) then raise exception '지금 신용으로는 %냥까지 빌릴 수 있어요', greatest(0, (s.credit - 2) * 300); end if;
  if p_weeks not in (2, 4) then raise exception '대출 기간을 확인하세요'; end if;
  r := bank_rate('loan');
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', p_amount, '대출', p_weeks || '주 대출 (주 ' || r || '%)');
  insert into loans(class_id, student_id, principal, owed, rate, weeks, left_weeks, opened_week) values (s.class_id, s.id, p_amount, p_amount, r, p_weeks, p_weeks, st.week);
end $$;

create or replace function s_repay(p_code text, p_number int, p_pin text, p_id uuid, p_amount int)
returns void language plpgsql security definer set search_path = public as $$
declare s students; l loans; a int;
begin
  s := s_me(p_code, p_number, p_pin);
  select * into l from loans where id = p_id and student_id = s.id and status <> 'repaid';
  if l.id is null then raise exception '갚을 대출이 없어요'; end if;
  a := least(p_amount, l.owed);
  if a <= 0 or a > wallet_of(s.id) then raise exception '지갑에 돈이 모자라요'; end if;
  update loans set owed = owed - a where id = l.id;
  insert into tx(class_id, student_id, account, amount, kind, memo) values (s.class_id, s.id, 'wallet', -a, '대출 상환', case when l.owed - a = 0 then '다 갚음' else '남은 빚 ' || (l.owed - a) || '냥' end);
  if l.owed - a = 0 then
    update loans set status = 'repaid' where id = l.id;
    if l.status = 'active' then update students set credit = least(5, credit + 1) where id = s.id; end if;
  end if;
end $$;

grant execute on function s_settings, s_shop, s_deposits, s_loans, s_move_savings, s_open_deposit, s_break_deposit, s_buy, s_borrow, s_repay to anon, authenticated;
grant execute on function t_save_settings, t_save_item, t_pay, t_settle, t_school_summary to authenticated;
revoke execute on function wallet_of, grade_of from public, anon, authenticated;
revoke insert, update, delete on deposits, loans, school_settings, rate_log, settle_log, school_admins from anon, authenticated;
revoke insert, update on shop_items from anon, authenticated;

insert into shop_items(name, price, history)
select x.n, x.p, jsonb_build_array(jsonb_build_object('week', 1, 'price', x.p)) from (values
  ('자리 고르기권(1주)', 300), ('점심 음악 신청권', 120), ('체육 놀이 고르기권(학급 공동)', 600), ('학급 도서 먼저 빌리기', 80), ('선생님과 점심 산책', 200)
) as x(n, p) where not exists (select 1 from shop_items);

-- =====================================================================
-- 권한 (새 Supabase 프로젝트는 표를 자동으로 공개하지 않을 수 있어 직접 지정)
-- 표 안의 어떤 줄을 볼 수 있는지는 위의 RLS 규칙이 정합니다.
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on classes, questions, practices, ratings, tx, units to authenticated;
grant select on school_settings, rate_log, shop_items, settle_log, deposits, loans, school_admins to authenticated;
grant delete on shop_items to authenticated;
grant execute on function is_my_class(uuid), is_admin() to anon, authenticated;
