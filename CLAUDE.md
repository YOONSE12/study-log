# 집중해 (study-log)

순공부 시간을 재는 타이머 웹앱이에요. 수능 모의고사 시간 재기, 과목별 기록, 친구와 공부 대결 기능이 있어요.

- 저장소: https://github.com/YOONSE12/study-log
- 사이트: https://yoonse12.github.io/study-log/ (GitHub Pages, `main` 브랜치 루트에서 배포)

## 파일

- `index.html` — 화면, 스타일, 메인 스크립트가 모두 들어 있는 한 파일. 타이머·기록·수능 과목 목록(`SUNEUNG`)·CSV 내보내기.
- `battle.js` — 친구 대결. ES 모듈이고, Firebase SDK(익명 로그인 + Firestore)를 gstatic CDN에서 동적으로 불러와요.
- `firebase-config.js` — `window.FIREBASE_CONFIG`. 지금은 `null`이라 친구 대결은 "준비 중" 안내만 나와요.
- `firestore.rules` — Firestore 보안 규칙.

## 실행과 배포

- 빌드 단계, 패키지, 테스트가 없어요. 순수 HTML/CSS/JS예요.
- `battle.js`가 모듈이라 `file://`로 열면 불러오지 못해요. 로컬에서는 `python3 -m http.server`로 띄워서 확인해요.
- `main`에 푸시하면 Pages가 자동으로 다시 배포돼요.
- `firestore.rules`는 푸시해도 Firebase에 반영되지 않아요. 규칙을 바꾸면 Firebase 쪽에 따로 올려야 해요.

## 구조

- 메인 스크립트와 `battle.js`는 전역으로만 이어져 있어요.
  - `window.focusStats()` — 지금 타이머 상태와 오늘·이번 주 시간을 돌려줘요.
  - `window.focusHelpers` — `human`, `hms`, `dayKey`, `startOfWeek`, `modeName`.
  - `studychange` 이벤트 — 저장할 때마다 `window`에 쏴요. `battle.js`가 이걸 듣고 Firestore에 올려요.
- 기록은 전부 브라우저 `localStorage`에 있어요. 키는 `studylog.*.v1`
  (`sessions`, `running`, `mode`, `exam`, `room`, `nick`). 모양을 바꾸면 기존 사용자의 기록이 깨지니, 키 버전을 올리거나 옮겨 주는 코드를 같이 넣어요.
- Firestore 모양: `rooms/{6자리 코드}`와 `rooms/{코드}/members/{uid}`. 자세한 필드는 `battle.js` 맨 위 주석에 있어요.
- `members` 문서에 필드를 더하거나 값 범위를 바꾸면 `firestore.rules`의 검사도 같이 고쳐요. 안 맞으면 쓰기가 거부돼요.

## 규칙

- 화면 글과 코드 주석은 한국어 해요체로 써요.
- 프레임워크나 빌드 도구를 들이지 않아요. 파일 하나로 열리는 단순함을 지켜요.
- `firebase-config.js`에는 웹용 공개 설정값만 넣어요. 서비스 계정 키 같은 비밀 값은 저장소에 올리지 않아요(공개 저장소예요).
