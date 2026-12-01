# Dropin(드로핀, 가제)

내 주변 사람들이 듣는 노래를 지도에 남기고, 발견해서 함께 듣는 음악 지도입니다.

> 이 저장소의 코드는 **화면과 동작을 미리 만들어 본 초안**입니다. 기획과 디자인은 팀 논의로 정합니다.

## 기획서

- [기획 요약](./기획요약_Dropin.md)
- [전체 기획서](./Dropin_서비스_기획서_전체.md)
- [한줄평 운영 원칙 (초안)](./dropin_memo_policy.md)
- [서비스 기획서 · 팀 공유안 (개정안)](./Dropin_서비스_기획서_개정안.md)
- [작성 기준 평가와 팀 결정](./Dropin_작성기준_평가와_팀결정.md)
- [디자인 규칙](./DESIGN.md) (화면을 고치기 전에 확인)

두 문서가 다른 부분은 팀에서 정합니다.

## 실행 방법

준비물: Node.js 20.9 이상, Mapbox 공개 토큰(`pk.`로 시작)

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

1. `web/.env.local`을 열고 `NEXT_PUBLIC_MAPBOX_TOKEN=` 뒤에 토큰을 붙여넣습니다.
2. 한줄평 AI 검수를 쓰려면 `OPENAI_API_KEY=` 뒤에 OpenAI API 키를 넣습니다. 키가 없으면 한줄평은 확인 지연 상태로 남아 공개되지 않습니다.
3. 서버를 다시 켭니다.
4. **Chrome이나 Safari**에서 http://localhost:3000 을 엽니다. VS Code 내장 브라우저에서는 노래가 재생되지 않습니다.

`.env.local`은 GitHub에 올리지 않습니다.

## 파이썬 백엔드

노래 검색과 한줄평 검수를 처리하는 FastAPI 서버입니다. 켜지 않아도 앱은 Next.js 안의 서버 코드로 동작합니다.

준비물: Python 3.10 이상

```bash
cd backend
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
cp .env.example .env
./.venv/bin/uvicorn main:app --reload --port 8000
```

1. `backend/.env`의 `OPENAI_API_KEY=` 뒤에 키를 붙여넣고 서버를 다시 켭니다.
2. `web/.env.local`에 `BACKEND_URL=http://127.0.0.1:8000`을 넣고 화면 서버도 다시 켭니다.
3. http://localhost:8000/docs 에서 API를 직접 시험할 수 있습니다.

Windows는 `./.venv/bin/` 대신 `.venv\Scripts\`를 씁니다.

| API | 하는 일 |
|---|---|
| `GET /api/search?q=` | 노래 검색 (DB의 곡 목록 + iTunes) |
| `POST /api/memo-review` | 한줄평 검수 |
| `GET /api/health` | 서버 상태 확인 |
| `GET·DELETE /api/me` | 내 정보, 회원 탈퇴 (로그인 필요) |
| `PUT /api/me/profile`, `POST /api/me/avatar` | 닉네임, 프로필 사진 (로그인 필요) |
| `GET /api/me/library`, `POST /api/me/library/import` | 저장한 곡과 반응 조회, 브라우저 기록 옮기기 (로그인 필요) |
| `PUT·DELETE /api/me/bookmarks/{곡 ID}`, `/api/me/reactions/{드랍 ID}` | 곡 저장, 반응 (로그인 필요) |
| `GET /api/drops` | 모두의 드랍과 반응 수 (로그인 불필요) |
| `POST /api/drops`, `POST /api/drops/{ID}/review`, `DELETE /api/drops/{ID}` | 드랍 남기기, 한줄평 다시 확인, 삭제 (로그인 필요) |
| `PUT /api/drops/{ID}/pin` | 내 드랍의 지도 핀 위치 (학교 경계 안만) |

검수 규칙은 `web/src/lib/memo.ts`·`memoPolicy.ts`와 `backend/memo_rules.py`에 함께 있습니다. 한쪽을 바꾸면 다른 쪽도 바꿉니다.

## 로그인 (Supabase)

설정이 없으면 로그인 없이 동작합니다. 로그인을 쓰려면 파이썬 백엔드도 켜야 합니다.

1. `web/.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `BACKEND_URL`을 넣습니다.
2. `backend/.env`에 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`를 넣습니다. **Secret key는 여기에만 넣습니다.**
3. Supabase를 처음 만들 때: SQL Editor에서 `supabase/migrations/`의 파일을 순서대로 실행하고, Authentication에서 Google만 켠 뒤 Redirect URL에 `http://localhost:3000/**`를 추가합니다.
4. 두 서버를 다시 켭니다.

- 둘러보기와 미리듣기는 로그인 없이 됩니다.
- 노래 남기기, 반응, 곡 저장, 내 드랍은 Google로 로그인해야 합니다. 화면 모드(마이페이지)와 날씨 효과(지도 상단)는 로그인 없이 바꿀 수 있습니다.
- 날씨 버튼은 `OFF → AUTO → 눈 시연` 순서로 바뀝니다. AUTO는 서울의 현재 날씨(Open-Meteo, `web/src/app/api/weather`)에 비나 눈이 있으면 효과를 보여줍니다. 눈 시연은 60초 동안이며 새로고침하면 AUTO로 돌아갑니다.
- 앱의 약관·개인정보처리방침(`web/src/lib/legal.ts`)은 법률 검토 전 초안입니다. 앱의 팝업과 `/privacy`, `/terms` 페이지가 같은 글을 보여줍니다.
- DB에 저장하는 것은 프로필(닉네임, 사진), 드랍, 저장한 곡, 반응입니다. 드랍과 반응 수는 모두에게 보이며 30초마다, 화면에 돌아올 때 새로 받습니다.
- 드랍의 곡 정보는 서버가 곡 ID로 확인하고, 한줄평은 서버에서 검수합니다. 한 사람은 10분에 10건까지 남길 수 있습니다. 신고 기능은 아직 없어, 부적절한 드랍은 Supabase의 `drops` 표에서 지웁니다.
- 한 사람이 드랍 하나에 이모지 4종을 각각 한 번씩 누를 수 있습니다. 먼저 만든 DB에는 `006_multiple_reactions.sql`을 실행해야 두 번째 이모지가 저장됩니다.
- `002_library.sql`, `004_drops.sql`을 실행하지 않은 환경에서는 해당 기록을 브라우저에 둡니다. 이 기능 전에 브라우저에 남긴 드랍은 그 브라우저에만 보입니다. 브라우저에 있던 기록은 로그인하면 계정으로 옮깁니다.
- 로그인 창에서 Google로 다녀오면 보던 학교와 곡 화면으로 돌아와, 누르려던 일을 이어서 합니다.

## 곡 목록 (DB)

검색은 DB의 `songs` 표에서 맞는 곡, iTunes 결과, DB의 비슷한 곡(오타) 순서로 보여줍니다. 표가 없거나 DB를 쓸 수 없으면 iTunes 결과만 보여줍니다. 지도의 예시 곡(`web/src/data/songs.json`)은 앱에 담겨 있습니다.

1. Supabase SQL Editor에서 `supabase/migrations/003_songs.sql`, `007_song_search.sql`을 실행합니다.
2. `web` 폴더에서 `npm run catalog -- kr`, `npm run catalog -- us`: 국내 가수 대표곡과 한국 인기차트, 빌보드 Hot 100 기록(2015년 이후)의 곡, 캐럴을 받아 `supabase/data/catalog.json`에 쌓습니다. 미리듣기와 앨범 이미지가 열리는 곡만 담습니다. 곡 정보는 Apple iTunes에서 받고, [빌보드 기록 자료](https://github.com/mhollingshead/billboard-hot-100)(비공식)는 곡을 고르는 데만 씁니다.
   곡명에 특정 글자가 들어간 곡을 더 담을 때는 `npm run catalog -- title 벗`처럼 실행합니다.
3. `backend` 폴더에서 `./.venv/bin/python upload_songs.py --upload`: DB에 올리고 곡 수와 크기를 알려줍니다. `--upload`를 빼면 올릴 곡 수만 보여줍니다.

팀의 Supabase에는 곡이 올라가 있어, 같은 DB를 쓰면 위 단계를 다시 할 필요가 없습니다.

### 검색 방식

| 입력 | 결과 |
|---|---|
| `밤편지`, `밤 편지`, `편지 밤`, `아이유 밤편지` | 띄어쓰기, 기호, 낱말 순서와 상관없이 찾습니다 |
| `ㅈㅇㄴ` | 초성으로 찾습니다 (DB의 곡만, 자음 2개부터) |
| `벗`, `눈` | 한글은 한 글자부터 찾습니다 (영문·숫자는 2글자부터) |
| `머라`, `좋ㅇ` | 입력하는 중인 글자로도 찾습니다 |
| `머라이어 캐리`, `테일러` | 외국 가수와 영문 이름 가수를 한글로 찾습니다 (`backend/artist_names.py`에 적은 가수) |
| `밤펀지`, `tayler swift` | 맞는 곡이 없으면 비슷한 곡을 보여줍니다 (DB의 곡만) |
| 가수 이름 | 그 가수의 DB 곡을 120곡까지 보여주고 iTunes 결과(최대 50곡)를 덧붙입니다 |

- 가수의 한글 이름을 더하려면 `backend/artist_names.py`에 적고 `upload_songs.py --upload`를 다시 실행합니다.
- 검색 칸을 만드는 규칙은 `backend/search_keys.py`, 결과 순서는 `backend/song_table.py`에 있습니다.
- `007_song_search.sql`은 **SQL 실행 → 곡 올리기 → 배포** 순서로 적용합니다. 곡을 올리기 전에는 DB 검색 칸이 비어 있습니다.

### 곡 DB 크기와 속도

**곡당 약 4.3KB, 5,774곡이 약 24.3MB**입니다. 그중 대부분은 검색 칸과 검색 색인입니다.

| 항목 | 값 |
|---|---|
| DB의 곡 (국내, 미국, 캐럴, 예시 곡) | 5,774곡 |
| 곡 표 크기 (검색 색인 포함) | 24.33MB, 곡당 4.31KB |
| DB 전체 / 무료 한도 | 35.7MB / 500MB |
| 더 담을 수 있는 곡 (추정, 회원 기록과 공간을 나눠 씀) | 약 10만 곡 |
| DB 검색 | 0.1~0.4초 |
| 화면의 곡 검색 전체 (처음 찾는 말, 대부분 iTunes 응답 시간) | 1.7~2.6초 |

속도는 개발 컴퓨터에서 잰 값입니다. 곡 목록은 앱 파일에 담지 않아 첫 화면 크기에는 영향이 없고, DB에는 음원과 이미지가 아니라 주소만 저장합니다.

## 위치와 핀

- 닉네임은 욕설, 혐오, 선정적 표현, 운영자 사칭, 연락처만 막습니다(`backend/nickname_review.py`). 한줄평 기준과 다르며, AI를 쓸 수 없으면 가입을 막지 않습니다.
- 위치가 막혀 있으면 쓰는 기기에 맞는 설정 방법을 보여줍니다(`web/src/lib/locationHelp.ts`).
- 가입(닉네임 설정)을 마치면 위치 허용을 안내합니다. **위치를 허용해야 노래를 남길 수 있습니다.** 둘러보기와 듣기는 허용하지 않아도 됩니다. 이 확인은 화면에서 합니다.
- 허용하면 지도에 **내 위치**가 보입니다. 현재 위치는 서버에 보내지 않습니다.
- 노래를 남기면 핀 놓을 자리를 고릅니다. 내가 그 학교 안에 있으면 내 위치, 아니면 학교 가운데에서 시작하고 학교 경계 안에서만 옮길 수 있습니다. **놓은 위치는 저장되어 다른 이용자에게 보입니다.**
- 지금은 고른 학교에 있는지는 확인하지 않습니다.
- `supabase/migrations/005_drop_pins.sql`을 실행해야 핀 위치가 저장됩니다. 실행 전에도 노래 남기기는 됩니다.

## 앨범 카드의 픽

학교마다 **지난주의 픽**(지난주 월~일), **이번 주의 픽**(이번 주 월요일부터), **이달의 픽**(이번 달 1일부터)이 돌아가며 보입니다. 기간은 한국 시각입니다.

- 그 기간에 가장 많이 올린 곡입니다. 같으면 반응이 많은 곡, 그것도 같으면 최신 곡입니다. 듣기 횟수는 기록하지 않습니다.
- 그 기간에 실제 드랍이 없으면 예시 곡을 보여주고 **예시**라고 표시합니다.
- 계산은 `backend/picks.py`, 예시 곡 선택은 `web/src/lib/picks.ts`, 화면은 `web/src/components/map/MoodSpot.tsx`입니다.

## 배포 (Vercel)

Vercel 프로젝트 하나에 화면(`web`)과 파이썬 서버(`backend`)를 함께 올립니다. 설정은 `vercel.json`에 있습니다(Vercel Services, 베타).

1. Vercel에서 저장소를 가져옵니다. Framework Preset은 **Services**, Root Directory는 저장소 맨 위 폴더입니다.
2. 환경 변수를 Vercel 화면에 직접 넣습니다. 값은 저장소에 올리지 않습니다.

| 쓰는 곳 | 환경 변수 |
|---|---|
| 화면 | `NEXT_PUBLIC_MAPBOX_TOKEN`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| 파이썬 서버 | `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` |
| Spotify | `SPOTIFY_CLIENT_ID`, `SPOTIFY_REDIRECT_URI`(`https://배포주소/api/spotify/callback`), `SPOTIFY_SESSION_SECRET` |

`BACKEND_URL`은 넣지 않습니다. 어느 요청이 파이썬 서버로 가는지는 `vercel.json`의 `rewrites`가 정합니다. **파이썬 API를 새로 만들면 여기에도 추가**해야 합니다.

3. 배포 주소를 Supabase(URL Configuration), Google(승인된 JavaScript 원본), Spotify(Redirect URIs), Mapbox(키의 주소 제한)에 등록합니다.
4. `https://배포주소/api/health`가 `ok`, `openaiKey`, `supabase` 모두 `true`인지 확인합니다.

파이썬 서버가 `backend` 밖의 파일을 새로 읽게 되면 `backend/shared_files.py`를 쓰고 `vercel.json`의 `buildCommand`에도 그 파일을 추가합니다.

## 초안에서 해볼 수 있는 것

- 지도에서 장소별 분위기와 앨범 카드(지난주·이번 주·이달의 픽) 보기, 확대해서 곡별 앨범 보기
- 앨범을 눌러 30초 미리듣기, 한 번 더 눌러 곡 카드 보기
- 전체듣기로 한 공간의 곡을 이어 듣기
- 노래를 검색해서 장소에 남기기, 이모지 누르기

## 초안에서 알아둘 것

- 사용자, 메모, 반응은 **가짜 데이터**이고 노래만 실제입니다.
- 로그인해 남긴 노래는 모두에게 보입니다. 로그인 설정이 없는 환경에서는 내 브라우저에만 저장됩니다.
- 위치 허용만 확인하고, 실제로 그 장소에 있는지는 확인하지 않습니다.
- 노래의 분위기는 직접 고르고, DJ 문장은 정해진 틀로 만듭니다.
- 공간은 한강 이북의 서울 대학 10곳입니다. 숙명여대는 캠퍼스 조각 중 가장 큰 것만 표시합니다.
- 지도는 Mapbox를 씁니다. 네이버 지도 화면(`?map=naver`)은 실험용이며 실제 키로 확인하지 않았습니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `backend/` | 파이썬 백엔드 (FastAPI) |
| `supabase/migrations/` | DB 표를 만드는 SQL |
| `supabase/data/` | DB에 올리는 곡 목록 |
| `web/src/components/` | 화면. `App.tsx`가 전체 상태를 관리 |
| `web/src/components/map/` | 지도와 앨범 표시 |
| `web/src/hooks/useDrops.ts` | 예시 데이터와 브라우저에 남긴 노래 |
| `web/src/hooks/useFeed.ts` | 모두의 드랍과 반응 수 (DB) |
| `web/src/hooks/useLibrary.ts` | 저장한 곡과 반응 (로그인하면 계정) |
| `web/src/hooks/usePlayer.ts` | 미리듣기 재생 |
| `web/src/lib/` | 분위기 계산, 확대 단계, 노래 검색 |
| `web/src/data/` | 장소, 데모 데이터, 노래 목록 |
| `font/` | Paperlogy 글꼴 원본 (SIL OFL 1.1) |
| `시연영상/` | 시연 영상과 발표 대본 |
| `vercel.json` | Vercel 배포 설정 |

## 데이터 출처

- 노래 정보와 미리듣기: Apple iTunes (provided courtesy of iTunes)
- 지도: Mapbox
- 날씨: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- 장소·동 경계: © OpenStreetMap contributors (ODbL)
