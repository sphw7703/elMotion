/* elMotion · Firebase 웹 앱 설정 (로그인·기록 동기화)
   Firebase 콘솔 → 프로젝트 설정 → '내 앱'의 웹 앱(</>) → firebaseConfig 값을 아래에 붙여 넣는다.
   이 값은 공개되어도 되는 식별 값이다(보안은 Firestore 규칙과 로그인이 맡는다). 값이 비어 있으면 앱은 로그인을 '준비 중'으로 보여 준다. */
window.ELM_FIREBASE = {
  apiKey: "AIzaSyAx19TWkT8ZQ_GQSb-B-NMvantcq5Vl-Fc",
  authDomain: "elmotion-loen.firebaseapp.com",
  projectId: "elmotion-loen",
  appId: "1:35218672703:web:7aa04eeba8d591f4527c8a",
  appCheckSiteKey: "6LcgiTwuAAAAAOZY90Ph9hcGFgr-xDaBHPxbIG_y",   // App Check(웹) Fraud Defense(reCAPTCHA Enterprise) 사이트 키 — 공개 값
};
