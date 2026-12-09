// 고객 견적 링크 서버 코드 (홈페이지 _worker.js 에 붙일 부분)
// 붙이는 법: _worker.js 맨 위에 이 파일 내용을 넣고, fetch 처리 맨 앞에
//   const q = await handleQuote(request, env); if (q) return q;
// 한 줄을 넣는다. 아래 CFG 세 줄은 실제 _worker.js 에 맞춰 이름만 바꾼다.
//
// 흐름
// 1) 총괄 앱 '고객 링크 보내기' → POST /api/quote/link (관리자 비밀번호)
//    상담후 견적서 화면에 나온 숫자를 그대로 보냄(서버에서 다시 계산하지 않음 → 금액 차이 없음).
//    서버는 토큰을 만들어 현장 카드에 quote 로 저장하고 링크를 돌려줌.
// 2) 고객 → /quote.html?id=&t= → GET /api/quote (토큰 맞을 때만)
// 3) 고객 서명 → POST /api/quote/sign → 서명 그림은 R2, 현장 카드에 signed 기록, 알림 발송.
// 4) 총괄 앱 → GET /api/quote/signed (관리자) → 새 서명 목록(첫 화면 '새 서명' 표시용).

const CFG = {
  kv: env => env.SITES,                 // 현장 카드 KV 바인딩 이름 (실제 이름으로)
  key: id => `site:${id}`,              // 현장 카드 KV 키 형식 (실제 형식으로)
  r2: env => env.IMAGES,                // R2 sungwoo-images 바인딩 이름 (실제 이름으로)
  imgBase: 'https://img.sungwoodesign.co.kr/',
  site: 'https://sungwoodesign.co.kr',
};

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const isAdmin = (req, env) => !!env.ADMIN_PASSWORD && req.headers.get('x-admin-password') === env.ADMIN_PASSWORD;
const token = () => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const getCard = async (env, id) => { const v = await CFG.kv(env).get(CFG.key(id)); return v ? JSON.parse(v) : null; };
const putCard = (env, id, c) => CFG.kv(env).put(CFG.key(id), JSON.stringify(c));
const cleanRows = rows => (Array.isArray(rows) ? rows : []).slice(0, 80)
  .map(r => [String(r[0] ?? '').slice(0, 40), String(r[1] ?? '').slice(0, 120), Math.round(Number(r[2]) || 0)])
  .filter(r => r[0] && r[2]);

async function handleQuote(request, env) {
  const url = new URL(request.url), p = url.pathname, m = request.method;
  if (!p.startsWith('/api/quote')) return null;

  // 1) 링크 만들기 (관리자)
  if (p === '/api/quote/link' && m === 'POST') {
    if (!isAdmin(request, env)) return J({ error: 'auth' }, 401);
    const b = await request.json().catch(() => null);
    if (!b || !b.id) return J({ error: 'bad' }, 400);
    const card = await getCard(env, b.id);
    if (!card) return J({ error: 'no site' }, 404);
    const q = b.quote || {};
    const keep = card.quote && card.quote.token && !b.renew;  // 같은 링크 유지(다시 보내도 링크 그대로)
    card.quote = {
      token: keep ? card.quote.token : token(),
      createdAt: new Date().toISOString(),
      customer: String(q.customer || card.customer || card.name || '').slice(0, 30),
      addr: String(q.addr || card.addr || '').slice(0, 80),
      pyeong: String(q.pyeong || '').slice(0, 20),
      date: String(q.date || '').slice(0, 10),
      manager: String(q.manager || '신우성').slice(0, 20),
      items: cleanRows(q.items),
      extra: cleanRows(q.extra),
      signed: keep ? card.quote.signed || null : null,
    };
    await putCard(env, b.id, card);
    return J({ ok: true, url: `${CFG.site}/quote.html?id=${encodeURIComponent(b.id)}&t=${card.quote.token}` });
  }

  // 4) 새 서명 목록 (관리자)
  if (p === '/api/quote/signed' && m === 'GET') {
    if (!isAdmin(request, env)) return J({ error: 'auth' }, 401);
    const list = await CFG.kv(env).get('quote:signed');
    return J(list ? JSON.parse(list) : []);
  }

  // 2) 고객이 견적 보기
  if (p === '/api/quote' && m === 'GET') {
    const id = url.searchParams.get('id'), t = url.searchParams.get('t');
    const card = id && await getCard(env, id);
    if (!card || !card.quote || !same(t, card.quote.token)) return J({ error: 'not found' }, 404);
    const { token: _t, ...pub } = card.quote;
    if (pub.signed) { const { ip: _ip, ...sg } = pub.signed; pub.signed = sg; }
    return J(pub);
  }

  // 3) 고객 서명
  if (p === '/api/quote/sign' && m === 'POST') {
    const b = await request.json().catch(() => null);
    if (!b) return J({ error: 'bad' }, 400);
    const card = await getCard(env, b.id);
    if (!card || !card.quote || !same(b.t, card.quote.token)) return J({ error: 'not found' }, 404);
    if (card.quote.signed) return J({ ok: true, already: true });
    const name = String(b.name || '').trim().slice(0, 30);
    const sig = String(b.sign || '');
    if (!name || !sig.startsWith('data:image/png;base64,') || sig.length > 600000) return J({ error: 'bad sign' }, 400);
    const bytes = Uint8Array.from(atob(sig.split(',')[1]), c => c.charCodeAt(0));
    const key = `sign/${b.id}/${Date.now()}-${token()}.png`;  // 추측 못 하는 주소
    await CFG.r2(env).put(key, bytes, { httpMetadata: { contentType: 'image/png' } });
    const signed = {
      name, at: new Date().toISOString(),
      meetDate: String(b.meetDate || '').slice(0, 10), meetTime: String(b.meetTime || '').slice(0, 20),
      meeting: String(b.meeting || '').slice(0, 40), signUrl: CFG.imgBase + key,
      ip: request.headers.get('cf-connecting-ip') || '',
    };
    card.quote.signed = signed;
    await putCard(env, b.id, card);
    // 새 서명 목록(최근 50개)
    const list = JSON.parse((await CFG.kv(env).get('quote:signed')) || '[]');
    list.unshift({ id: b.id, customer: card.quote.customer, addr: card.quote.addr, at: signed.at, meeting: signed.meeting, seen: false });
    await CFG.kv(env).put('quote:signed', JSON.stringify(list.slice(0, 50)));
    await notify(env, card.quote, signed).catch(() => {});
    return J({ ok: true });
  }
  return J({ error: 'not found' }, 404);
}

// 알림: 설정된 것만 보냄(설정 전엔 아무것도 안 함 → 관리 앱 '새 서명'으로 확인)
async function notify(env, q, s) {
  const total = [...q.items, ...q.extra].reduce((a, r) => a + r[2], 0).toLocaleString('ko-KR');
  const text = `[서명 완료] ${q.customer} 고객님\n현장: ${q.addr}\n총 견적: ${total}원\n미팅 요청: ${s.meeting}`;
  const jobs = [];
  // 이메일 (Resend: env.RESEND_KEY, 보내는 주소는 도메인 인증 후)
  if (env.RESEND_KEY) jobs.push(fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'noreply@sungwoodesign.co.kr', to: env.NOTIFY_EMAIL || 'sungwoo0927@naver.com', subject: `[서명 완료] ${q.customer} 고객님`, text }),
  }));
  // 문자 (SOLAPI 등 문자 서비스 키를 넣으면 여기서 보냄 — 서비스 정한 뒤 채우기)
  // if (env.SMS_KEY) jobs.push(...)
  await Promise.all(jobs);
}

if (typeof module !== 'undefined') module.exports = { handleQuote, CFG };
