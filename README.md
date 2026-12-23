# 집중해 (공부일지)

순공부 시간을 재는 타이머 웹앱이에요. 설치 없이 브라우저에서 바로 쓸 수 있어요.

👉 **https://yoonse12.github.io/study-log/**

## 기능

- **순공부 타이머** — 공부한 시간만 재고, 오늘·이번 주 합계를 보여줘요.
- **수능 모의고사 시간 재기** — 수능 과목별 시험 시간에 맞춰 잴 수 있어요.
- **과목별 기록** — 과목마다 얼마나 공부했는지 남기고, CSV로 내보낼 수 있어요.
- **친구와 공부 대결** — 6자리 방 코드로 친구와 공부 시간을 겨뤄요. (지금은 준비 중이에요.)

## 기록은 어디에 저장되나요

기록은 전부 쓰고 있는 브라우저(`localStorage`)에만 저장돼요. 서버로 보내지 않아요.
브라우저 데이터를 지우거나 다른 기기에서 열면 기록이 보이지 않으니, 남겨 두고 싶으면 CSV로 내보내 주세요.

## 내 컴퓨터에서 실행하기

빌드나 설치할 패키지가 없어요. 폴더에서 간단한 서버만 띄우면 돼요.

```bash
git clone https://github.com/YOONSE12/study-log.git
cd study-log
python3 -m http.server
```

그다음 브라우저에서 http://localhost:8000 을 열어요.
`index.html`을 더블클릭해서(`file://`) 열면 친구 대결 스크립트를 불러오지 못해요.

## 파일

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면, 스타일, 타이머·기록 스크립트 |
| `battle.js` | 친구 대결 (Firebase 익명 로그인 + Firestore) |
| `firebase-config.js` | Firebase 웹 설정값. `null`이면 친구 대결이 "준비 중"으로 나와요. |
| `firestore.rules` | Firestore 보안 규칙 |

## 친구 대결 켜기

1. Firebase 프로젝트를 만들고 익명 로그인과 Firestore를 켜요.
2. `firebase-config.js`의 `window.FIREBASE_CONFIG`에 웹 앱 설정값을 넣어요.
3. `firestore.rules`를 Firebase에 따로 올려요. (저장소에 푸시해도 반영되지 않아요.)

## 배포

`main` 브랜치에 푸시하면 GitHub Pages가 자동으로 다시 배포해요.
