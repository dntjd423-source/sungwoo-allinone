# 고객 견적 링크 (4단계) — 홈페이지에 넣을 준비물

| 파일 | 넣을 곳 | 할 일 |
|---|---|---|
| quote.html | 홈페이지 /quote.html | 그대로 복사. img/ 의 hero.jpg·logo.png·kakao-card.jpg 도 같이(또는 R2). og:image 를 절대주소로 |
| worker-quote.js | _worker.js | 맨 위에 붙이고 fetch 맨 앞에 `const q = await handleQuote(request, env); if (q) return q;`. CFG 의 KV·R2 바인딩 이름과 현장 카드 키 형식을 실제 것으로 |
| admin-quote-link.js | estimate-admin.html | `<script src>` 로 넣고, 상담후 견적서에 '고객 링크 보내기' 버튼. `QuoteLink.collect` 를 상담후 견적서 실제 값(공정별 금액·공과잡비·기업이윤·고객정보)으로 연결. 첫 화면에 `QuoteLink.newSigns()` 로 '새 서명' 표시 |
| 보낼문구.md | — | 카톡·문자 문구(관리 앱 복사 버튼에 이미 들어 있음) |

시험(2026-12-09, 화면 없이): 링크 만들기 → 고객 화면에 금액 표시 → 서명·날짜 보내기 → 다시 열면 완료 화면, 틀린 토큰은 '열 수 없어요'. 모두 통과(서버는 가짜 KV/R2로).

남은 설정(사용자):
- 서명 알림 이메일: Resend 가입 + sungwoodesign.co.kr 도메인 인증 → Cloudflare 비밀 RESEND_KEY. 그 전엔 관리 앱 '새 서명'으로 확인.
- 문자 알림: 문자 서비스(예: SOLAPI) 가입·발신번호 등록 후 키. 카카오 알림톡은 채널 승인 후.

주의: 서명 그림은 R2 sign/ 아래 추측 못 하는 주소로 저장. 견적을 고쳐 다시 보내면 같은 링크에 새 금액이 들어가고, 이미 서명한 기록은 남음.
