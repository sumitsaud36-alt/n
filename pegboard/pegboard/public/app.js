const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => `£${(c / 100).toFixed(2)}`;
const day = (iso) => new Date(iso + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

const state = { q: '', category: '', tools: [], members: [] };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 2600);
}

async function load() {
  const params = new URLSearchParams({ q: state.q, category: state.category });
  const [tools, stats] = await Promise.all([api('/tools?' + params), api('/stats')]);
  state.tools = tools;
  renderSummary(stats); renderCats(stats.categories); renderBoard();
}

function renderSummary(s) {
  const onWall = s.total - s.out;
  let html = `${onWall} of ${s.total} tools are on the wall.`;
  if (s.overdue) html += ` <b>${plural(s.overdue, 'tool')} overdue.</b>`;
  html += ` ${plural(s.loans_total, 'loan')} so far, ${money(s.fees_cents)} in late fees.`;
  $('#summary').innerHTML = html;
}

function renderCats(cats) {
  $('#cats').innerHTML = ['', ...cats].map((c) =>
    `<button type="button" data-c="${esc(c)}" aria-pressed="${c === state.category}">${c || 'All'}</button>`).join('');
}

function renderBoard() {
  $('#empty').hidden = state.tools.length > 0;
  $('#board').innerHTML = state.tools.map((t) => {
    const label = t.status === 'in' ? 'On the wall'
      : t.status === 'overdue' ? `${esc(t.borrower)} · ${plural(t.days_over, 'day')} late`
      : `${esc(t.borrower)} · back ${day(t.due_on)}`;
    return `<li><button class="tag ${t.status}" data-id="${t.id}">
      <h2>${esc(t.name)}</h2><span class="cat">${esc(t.category)}, ${esc(t.condition)}</span>
      <span class="state">${label}</span></button></li>`;
  }).join('');
}

const dlg = $('#dlg'), body = $('#dlgBody');

function openTool(t) {
  if (t.status === 'in') {
    body.innerHTML = `<h3>${esc(t.name)}</h3><p>${esc(t.note || 'No special instructions.')}<br>
      Late fee: ${money(t.late_fee_per_day_cents)} a day.</p>
      <label for="who">Who is borrowing it?</label>
      <select id="who">${state.members.map((m) => `<option value="${m.id}">${esc(m.name)}, ${esc(m.street)}</option>`).join('')}</select>
      <label for="days">For how long?</label>
      <select id="days"><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option></select>
      <p class="err" id="err"></p>
      <div class="actions"><button class="btn main" id="go" type="button">Check out</button><button class="btn" value="cancel">Cancel</button></div>`;
    $('#go').onclick = async () => {
      try {
        await api('/loans', { method: 'POST', body: JSON.stringify({ tool_id: t.id, member_id: +$('#who').value, days: +$('#days').value }) });
        dlg.close(); toast(`${t.name} checked out.`); load();
      } catch (e) { $('#err').textContent = e.message; load(); }
    };
  } else {
    const fee = t.days_over * t.late_fee_per_day_cents;
    body.innerHTML = `<h3>${esc(t.name)}</h3>
      <p>${esc(t.borrower)} has had it since before ${day(t.due_on)}.
      ${t.days_over ? `It is ${plural(t.days_over, 'day')} late, so the fee is ${money(fee)}.` : 'No late fee.'}</p>
      <p class="err" id="err"></p>
      <div class="actions"><button class="btn main" id="go" type="button">Mark returned</button><button class="btn" value="cancel">Cancel</button></div>`;
    $('#go').onclick = async () => {
      try {
        const r = await api(`/loans/${t.loan_id}/return`, { method: 'POST' });
        dlg.close(); toast(r.fee_cents ? `Returned. Late fee ${money(r.fee_cents)}.` : `${t.name} is back on the wall.`); load();
      } catch (e) { $('#err').textContent = e.message; load(); }
    };
  }
  dlg.showModal();
}

$('#board').addEventListener('click', (e) => {
  const b = e.target.closest('.tag'); if (b) openTool(state.tools.find((t) => t.id === +b.dataset.id));
});
$('#cats').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  state.category = b.dataset.c; load();
});
let wait; $('#q').addEventListener('input', (e) => { clearTimeout(wait); wait = setTimeout(() => { state.q = e.target.value.trim(); load(); }, 180); });

state.members = await api('/members');
load();
