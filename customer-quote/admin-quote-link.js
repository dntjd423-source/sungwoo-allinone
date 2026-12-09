// 현장 총괄 관리 앱(estimate-admin.html)에 붙일 '고객 링크 보내기' 버튼 코드
// 붙이는 법: estimate-admin.html 끝에 <script src="admin-quote-link.js"></script>
//   상담후 견적서 화면에 <button onclick="QuoteLink.open()">고객 링크 보내기</button>
//   QuoteLink.collect 를 앱 안 상담후 견적서 값으로 채우는 함수로 바꿔 끼움(내일 실제 코드 보고 연결).
//   → 서버에서 다시 계산하지 않고 화면의 숫자를 그대로 보내므로 견적서와 금액이 같음.
(() => {
  const css = `
  .ql-bg{position:fixed;inset:0;background:rgba(20,18,16,.45);display:grid;place-items:center;z-index:9999;padding:16px}
  .ql{background:#fff;max-width:440px;width:100%;border:1px solid #1d1b19;padding:7px;font:15px/1.6 "Noto Sans KR",sans-serif;color:#1d1b19}
  .ql>div{border:1px solid #1d1b19;padding:20px}
  .ql h3{font:700 20px "Gowun Batang",serif;margin:0 0 6px}
  .ql p{margin:0 0 12px;color:#76706a;font-size:14px}
  .ql input{width:100%;font:14px monospace;padding:10px;border:1px solid #e6e0da;margin-bottom:10px}
  .ql button{width:100%;min-height:46px;margin-top:8px;border:1px solid #e6e0da;background:#fff;font:500 15px "Noto Sans KR";cursor:pointer}
  .ql button.k{background:#1d1b19;color:#fff;border-color:#1d1b19}
  .ql .ok{color:#a8582f;font-size:13px;min-height:20px;margin-top:6px}
  .ql .sg{background:#f7f3ef;padding:10px 12px;margin-bottom:10px;font-size:14px}`;
  const kakao = (n, u) => `[성우디자인] ${n} 고객님, 오늘 상담 감사드립니다.\n\n말씀 나눈 내용으로 상담 후 견적서를 보내드려요.\n확인하고 서명해 주시면 편하신 미팅 날짜를 바로 고르실 수 있어요.\n\n${u}\n\n궁금하신 점은 편하게 연락 주세요.\n담당 신우성 010-4455-7490`;
  const sms = (n, u) => `[성우디자인] ${n}님, 상담 후 견적서입니다. 확인·서명 후 미팅 날짜를 골라 주세요. ${u} 문의 010-4455-7490`;
  const pw = () => sessionStorage.getItem('adminPw') || localStorage.getItem('adminPw') || '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const copy = async (t, el) => { try { await navigator.clipboard.writeText(t); el.textContent = '복사했어요. 카톡/문자 창에 붙여 넣으세요.'; } catch { el.textContent = '복사가 안 돼요. 위 링크를 길게 눌러 복사해 주세요.'; } };

  const QuoteLink = {
    // ↓ 내일 estimate-admin 실제 값으로 연결: { id, quote:{customer,addr,pyeong,date,manager,items:[[공정,설명,금액]],extra:[['공과잡비','',금액],['기업이윤','',금액]]} }
    collect: () => { throw new Error('collect 미연결'); },
    async open(renew = false) {
      if (!document.getElementById('ql-css')) { const s = document.createElement('style'); s.id = 'ql-css'; s.textContent = css; document.head.appendChild(s); }
      const d = QuoteLink.collect();
      const r = await fetch('/api/quote/link', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-password': pw() }, body: JSON.stringify({ ...d, renew }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { alert(r.status === 401 ? '관리자 비밀번호를 다시 확인해 주세요.' : '링크를 만들지 못했어요.'); return; }
      const st = await fetch(`/api/quote?${new URL(j.url).searchParams}`).then(x => x.json()).catch(() => ({}));
      const n = d.quote.customer || '';
      const bg = document.createElement('div'); bg.className = 'ql-bg';
      bg.innerHTML = `<div class="ql"><div><h3>고객 링크 보내기</h3><p>${esc(n)} 고객님께 상담 후 견적서를 보내요. 견적을 고친 뒤 다시 누르면 같은 링크에 새 금액이 들어가요.</p>
        ${st.signed ? `<div class="sg">서명 완료 · ${esc(st.signed.name)} · 미팅 요청 ${esc(st.signed.meeting)}</div>` : ''}
        <input readonly value="${esc(j.url)}"><button class="k" data-c="k">카톡 문구 복사</button><button data-c="s">문자 문구 복사</button><button data-c="x">닫기</button><div class="ok"></div></div></div>`;
      bg.onclick = e => { const c = e.target.dataset && e.target.dataset.c, ok = bg.querySelector('.ok');
        if (e.target === bg || c === 'x') bg.remove(); else if (c === 'k') copy(kakao(n, j.url), ok); else if (c === 's') copy(sms(n, j.url), ok); };
      document.body.appendChild(bg);
    },
    // 관리 앱 첫 화면용: 새 서명 개수
    async newSigns() { const r = await fetch('/api/quote/signed', { headers: { 'x-admin-password': pw() } }); return r.ok ? (await r.json()).filter(x => !x.seen) : []; },
  };
  window.QuoteLink = QuoteLink;
})();
