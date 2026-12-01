// =====================================================================
// TRA THEO MÔ TẢ VỤ VIỆC (01/12/2026)
// Gõ mô tả bằng lời thường → tìm hành vi gần nhất trong bảng tính phạt (QTP.H + QT_ND)
// và các khoản, điểm nguyên văn gần nhất trong NĐ 339/2026, NĐ 123/2024, NĐ 281/2026.
// So khớp không dấu, theo từ và cụm 2 từ, có bảng từ đồng nghĩa ngoài hiện trường → từ trong nghị định.
// =====================================================================
{
const slot = document.getElementById('timSlot');
if (slot && window.QTP) {
const st = document.createElement('style');
st.textContent = `.timband{background:var(--bg)}
.timbox{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}
.timbox textarea{flex:1 1 420px;min-height:72px;resize:vertical;line-height:1.5}
.timbox .btn{flex:none;align-self:flex-start}
.timchips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}
.timchips button{all:unset;cursor:pointer;font-size:13px;padding:5px 10px;border-radius:999px;background:var(--soft);border:1px solid var(--line)}
.timchips button:hover,.timchips button:focus-visible{border-color:var(--red);color:var(--red)}
.timgrid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px;margin-top:18px;align-items:start}
@media(max-width:900px){.timgrid{grid-template-columns:minmax(0,1fr)}}
.timgrid h4{margin:0 0 8px;font-size:16px}
.timnote{padding:10px 12px;border-radius:10px;background:var(--red2);font-size:14px;margin:12px 0 0}
.timdet{font-size:13px;color:var(--mute);margin:10px 0 0}
.timcard{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0 0 10px;background:var(--bg)}
.timcard.best{border-color:var(--red);box-shadow:inset 3px 0 0 var(--red)}
.timcard h5{margin:0 0 4px;font-size:15px;line-height:1.4}
.timcard .meta{font-size:13px;color:var(--mute);margin:0 0 6px}
.timcard .fine{font-weight:700;font-size:15px}
.timcard .why{font-size:13px;color:var(--mute);margin:6px 0 0}
.timcard .actions{margin-top:8px;gap:8px}.timcard .actions .btn{min-height:36px;padding:6px 12px;font-size:14px}
.timlvl{display:inline-block;font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;margin-left:6px;vertical-align:1px;background:var(--soft);color:var(--mute)}
.timlvl.hi{background:var(--red);color:#fff}
.timpas{list-style:none;margin:0;padding:0}
.timpas li{border-bottom:1px solid var(--line)}
.timpas button{all:unset;box-sizing:border-box;display:block;width:100%;padding:10px 4px;cursor:pointer;font-size:14px;line-height:1.5}
.timpas button:hover,.timpas button:focus-visible{background:var(--soft);outline:2px solid var(--red)}
.timpas small{display:block;color:var(--mute);font-size:12.5px;margin-bottom:2px}
.timpas .fn{display:block;font-size:13px;margin-top:3px}
.timband mark{background:light-dark(#ffe27a,#6b5512);color:inherit;border-radius:3px}`;
document.head.appendChild(st);

slot.outerHTML = `<section class="band timband" id="tra-cuu" aria-label="Tra theo mô tả vụ việc"><div class="wrap">
<h3>Tra theo mô tả vụ việc</h3>
<p class="hint" style="margin:0 0 12px">Gõ sự việc bằng lời thường như khi ghi chép hiện trường. Trang tìm hành vi gần nhất trong nghị định, kèm căn cứ và mức phạt. Ghi diện tích, “công ty” hoặc “tổ chức” thì trang tự điền sẵn vào phần tính phạt.</p>
<div class="timbox"><textarea id="timQ" placeholder="Ví dụ: hộ ông A xây nhà 3 tầng không có giấy phép, cơi nới ban công ra vỉa hè…" aria-label="Mô tả vụ việc"></textarea><button class="btn" type="button" id="timGo">Tìm</button></div>
<div class="timchips" id="timEx" aria-label="Ví dụ"></div>
<div id="timOut" aria-live="polite"></div>
</div></section>`;

const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set('va cua la cac nhung mot nhu thi tai cho voi de da dang duoc bi nay do theo tren khi hoac ma ve tu den nguoi viec hanh vi doi sau day cung con thuoc so nhieu ong ba anh chi em no kia'.split(' '));
const toks = s => norm(s).split(' ').filter(w => w && !STOP.has(w));
function feats(s) { const t = toks(s), f = t.slice(); for (let i = 0; i + 1 < t.length; i++) f.push(t[i] + '_' + t[i + 1]); return f; }

// Lời hiện trường → từ ngữ trong nghị định (khóa đã bỏ dấu)
const SYN = [
  [['khong phep', 'ko phep', 'k phep', 'chua co phep', 'khong xin phep', 'chua xin phep', 'xay chui', 'khong gpxd', 'chua co gpxd'], 'khong co giay phep xay dung'],
  [['sai phep', 'lo phep', 'xay qua phep', 'vuot tang', 'them tang', 'xay lo', 'vuot phep', 'sai gpxd', 'xay vuot'], 'sai noi dung giay phep xay dung xay moi'],
  [['coi noi', 'ban cong', 'mai che', 'mai hien', 'lan khong gian', 'do ra', 'nho ra', 'vuon ra'], 'coi noi lan chiem khong gian'],
  [['nut', 'lun', 'sap', 'nghieng', 'hang xom', 'nha ben canh', 'nha lien ke', 'nha ke ben'], 'lun nut hu hong cong trinh lan can'],
  [['cat da', 'cat soi', 'da hoc', 'gach', 'xa ban', 'cat xay dung', 'roi vai', 'phe thai', 'xa thai xay dung', 'vat lieu', 'vlxd', 'bui'], 'vat lieu xay dung che chan roi vai'],
  [['chat cay', 'cat cay', 'dao goc', 'cay xanh', 'cay duong', 'cay cong cong', 'tia canh', 'do cay'], 'cay xanh chat ha xam hai'],
  [['dat ruong', 'dat lua', 'ruong lua', 'ruong'], 'dat trong lua'],
  [['dat nong nghiep', 'dat vuon', 'dat trong cay', 'dat rau', 'dat hoa mau'], 'dat nong nghiep'],
  [['xay tren dat', 'xay nha tren', 'chuyen muc dich', 'len dat o', 'chuyen sang dat o', 'lam nha tren'], 'chuyen muc dich su dung dat sang dat o phi nong nghiep'],
  [['dat cong', 'dat nha nuoc', 'dat uy ban', 'dat phuong quan ly'], 'dat do co quan to chuc nha nuoc quan ly lan chiem'],
  [['lan dat', 'chiem dat', 'dat hanh lang', 'lan ranh', 'lan sang'], 'lan chiem dat'],
  [['rao', 'tuong rao', 'chan loi', 'bit loi', 'loi di', 'duong di chung', 'kiet chung', 'hem chung'], 'can tro nguoi khac su dung dat tuong rao'],
  [['san lap', 'do dat', 'dao dat', 'ha thap', 'lay dat', 'boc dat', 'lap ao', 'lap ho'], 'huy hoai dat bien dang dia hinh'],
  [['tiep tuc xay', 'van xay', 'xay tiep', 'khong dung thi cong', 'bat chap'], 'tiep tuc thuc hien sau khi lap bien ban vi pham hanh chinh'],
  [['tai pham', 'vi pham lai', 'lan thu hai'], 'tai pham'],
  [['bang phep', 'bien phep', 'khong treo', 'khong cong khai'], 'cong khai giay phep xay dung'],
  [['thoat nuoc', 'ong cong', 'cong thoat', 'nuoc thai', 'xa thai', 'dau noi', 'muong'], 'thoat nuoc dau noi xa'],
  [['cot nen', 'nen nha', 'cao do', 'nang nen', 'ton nen'], 'cao do nen'],
  [['chung cu', 'phan so huu chung', 'ham xe', 'hanh lang chung', 'san thuong'], 'nha chung cu phan so huu chung'],
  [['khong dang ky', 'sang ten', 'bien dong', 'mua ban dat', 'tach thua'], 'dang ky dat dai bien dong'],
  [['moc gioi', 'moc dia gioi', 'cot moc'], 'moc dia gioi'],
  [['khoi cong', 'thong bao khoi cong'], 'thong bao khoi cong'],
  [['quy hoach', 'chi gioi', 'lo gioi'], 'sai quy hoach chi gioi xay dung'],
  [['cai tao', 'sua chua', 'sua nha', 'nang cap'], 'sua chua cai tao'],
  [['kinh doanh', 'quan an', 'karaoke', 'kho hang', 'nha xuong', 'cho thue'], 'su dung sai muc dich']
];
const FIELD = [['via he', 'long duong', 'le duong', 'lan duong', 'buon ban via he'], ['quang cao', 'bang ron', 'bien hieu'], ['rac', 've sinh', 'xa rac']];
function expand(q) {
  const n = ' ' + norm(q) + ' ', add = [], hit = [];
  for (const [keys, to] of SYN) for (const k of keys) if (n.includes(' ' + k + ' ')) { add.push(to); hit.push(k); break; }
  // Đất nông nghiệp, đất lúa + làm nhà, xây → chuyển mục đích sang đất ở
  if (/ (dat ruong|ruong|dat lua|dat nong nghiep|dat vuon|dat trong cay) /.test(n) && / (lam nha|xay nha|xay|lam quan|lam kho) /.test(n)) add.push('chuyen muc dich su dung dat sang dat o');
  return { text: q + ' ' + add.join(' '), hit };
}

// ---------- kho 1: hành vi trong phần tính phạt ----------
const ND = window.QT_ND || {};
const B = QTP.H.map(h => {
  const d = ND[h.id] || {};
  const parts = [[h.t, 3], [h.c, 1], [(d.nd || []).join(' '), 1.6], [(d.xm || []).join(' '), 0.6], [h.kp, 0.5]];
  const tf = new Map(); let len = 0;
  for (const [txt, w] of parts) for (const f of feats(txt)) { tf.set(f, (tf.get(f) || 0) + w); len += w; }
  return { h, tf, len };
});
const idfOf = docs => { const df = new Map(); for (const d of docs) for (const f of d.tf.keys()) df.set(f, (df.get(f) || 0) + 1); const N = docs.length; return f => Math.log(1 + (N - (df.get(f) || 0) + 0.5) / ((df.get(f) || 0) + 0.5)); };
const idfB = idfOf(B), avgB = B.reduce((a, d) => a + d.len, 0) / B.length;
function bm25(qf, d, idf, avg) {
  let s = 0; const seen = new Set();
  for (const f of qf) { if (seen.has(f)) continue; seen.add(f); const tf = d.tf.get(f); if (!tf) continue;
    const w = f.includes('_') ? 1.8 : 1; s += w * idf(f) * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * d.len / avg)); }
  return s;
}

// ---------- kho 2: khoản, điểm nguyên văn ----------
let P = null, idfP = null, avgP = 1;
const NAMES = { '339': 'NĐ 339/2026', '123': 'NĐ 123/2024', '281': 'NĐ 281/2026' };
fetch('app/van_ban.json').then(r => r.json()).then(j => {
  P = [];
  for (const d of j.docs) for (const a of d.a) {
    let khoan = '';
    for (const [k, p, t] of a.p) {
      if (k && !p) khoan = t;
      const fine = /ph[aạ]t ti[eề]n t[uừ] ([\d.]+) ?đ[oồ]ng đ[eế]n ([\d.]+) ?đ[oồ]ng/i.exec(p ? khoan : t);
      const tf = new Map(); let len = 0;
      for (const f of feats(t)) { tf.set(f, (tf.get(f) || 0) + 1); len++; }
      for (const f of feats(a.t)) { tf.set(f, (tf.get(f) || 0) + 0.5); len += 0.5; }
      if (p) for (const f of feats(khoan.slice(0, 220))) { tf.set(f, (tf.get(f) || 0) + 0.4); len += 0.4; }
      P.push({ d: d.id, n: a.n, k, p, t, at: a.t, fine: fine ? [fine[1], fine[2]] : null, tf, len });
    }
  }
  idfP = idfOf(P); avgP = P.reduce((a, d) => a + d.len, 0) / P.length;
  if ($('#timQ').value.trim()) run();
}).catch(() => { P = []; });

// ---------- nhận diện thêm từ mô tả ----------
function detect(q) {
  const n = norm(q), out = {};
  let m = /(\d+(?:[.,]\d+)?)\s*(m2|m²|met vuong|m vuong)/.exec(q.toLowerCase().normalize('NFC')) || /(\d+(?:[.,]\d+)?)\s*(m2|met vuong|m vuong)\b/.exec(n);
  if (m) out.dt = String(Number(m[1].replace(',', '.')));
  m = /(\d+(?:[.,]\d+)?)\s*(ha|hec ta|hecta)\b/.exec(n); if (m) out.dt = String(Number(m[1].replace(',', '.')) * 10000);
  if (/\b(cong ty|doanh nghiep|to chuc|chu dau tu du an|tnhh|co phan|hop tac xa|nha thau)\b/.test(n)) out.dtg = 'tc';
  else if (/\b(ho gia dinh|ca nhan|ho ong|ho ba|ong|ba|nguoi dan|ho dan)\b/.test(n)) out.dtg = 'cn';
  if (/\b(da xay xong|da hoan thanh|dua vao su dung|da o|dang o)\b/.test(n)) out.tt = 'xong';
  else if (/\b(dang xay|dang thi cong|dang lam)\b/.test(n)) out.tt = 'dang';
  return out;
}
const fieldNote = q => { const n = ' ' + norm(q) + ' '; const f = FIELD.find(ks => ks.some(k => n.includes(' ' + k + ' '))); return f ? f[0] : null; };

const money = v => { const n = Number(String(v).replace(/\./g, '')); return n >= 1e9 ? (n / 1e9).toLocaleString('vi-VN') + ' tỷ' : (n / 1e6).toLocaleString('vi-VN') + ' tr'; };
function hlText(t, qf) {
  const words = new Set(qf.filter(f => !f.includes('_') && (!idfP || idfP(f) > 2.2)));
  return esc(t).replace(/[\p{L}\p{N}]+/gu, w => words.has(norm(w)) ? `<mark>${w}</mark>` : w);
}
function snippet(t, qf) {
  const words = new Set(qf.filter(f => !f.includes('_'))); const parts = t.split(/(\s+)/); let best = 0, bi = 0;
  for (let i = 0; i < parts.length; i++) { let c = 0; for (let j = i; j < Math.min(parts.length, i + 40); j++) if (words.has(norm(parts[j]))) c++; if (c > best) { best = c; bi = i; } }
  const s = Math.max(0, bi - 6); const out = parts.slice(s, s + 70).join(''); return (s ? '… ' : '') + out + (s + 70 < parts.length ? ' …' : '');
}

const LVN = QTP.LV;
function run() {
  const raw = $('#timQ').value.trim(), out = $('#timOut');
  if (raw.length < 3) { out.innerHTML = ''; return; }
  const ex = expand(raw), qf = feats(ex.text), det = detect(raw), fn = fieldNote(raw);
  const rb = B.map(d => ({ h: d.h, s: bm25(qf, d, idfB, avgB) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 5);
  const top = rb.length ? rb[0].s : 0;
  const rp = P && idfP ? P.map(d => ({ d, s: bm25(qf, d, idfP, avgP) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8) : null;
  const detTxt = [det.dt ? `diện tích ${Number(det.dt).toLocaleString('vi-VN')} m²` : '', det.dtg ? (det.dtg === 'tc' ? 'đối tượng là tổ chức' : 'đối tượng là cá nhân / hộ gia đình') : '', det.tt ? (det.tt === 'xong' ? 'hành vi đã kết thúc' : 'hành vi đang thực hiện') : ''].filter(Boolean);
  out.innerHTML = `${fn ? `<p class="timnote">Có nhắc tới <b>${esc(fn.replace('via he', 'vỉa hè').replace('quang cao', 'quảng cáo').replace('rac', 'rác, vệ sinh'))}</b>: phần này thuộc nghị định giao thông, môi trường hoặc quảng cáo, chưa có trong bộ nghị định của trang. Kết quả dưới đây chỉ phần xây dựng, đất đai, hạ tầng.</p>` : ''}
  ${detTxt.length ? `<p class="timdet">Nhận ra: ${detTxt.join(' · ')}. Khi bấm “Tính mức phạt”, các thông tin này được điền sẵn.</p>` : ''}
  <div class="timgrid"><section aria-label="Hành vi gần nhất"><h4>Hành vi gần nhất trong bảng tính phạt</h4>
  ${rb.length ? rb.map((x, i) => { const h = x.h, lvl = x.s >= top * 0.75 ? '<span class="timlvl hi">Khớp nhiều</span>' : x.s >= top * 0.45 ? '<span class="timlvl">Có thể</span>' : '<span class="timlvl">Ít khớp</span>';
    return `<article class="timcard${i === 0 ? ' best' : ''}"><h5>${esc(h.t)}${lvl}</h5><p class="meta">${esc(h.c)} · ${esc(LVN[h.lv])}</p>
    <div class="fine">${esc(QTP.base(h))} <span style="font-weight:400;font-size:13px;color:var(--mute)">· mức gốc của ${h.b === 'tc' ? 'tổ chức (cá nhân = 1/2)' : 'cá nhân (tổ chức ×2)'}${h.k === 'dt' ? ', theo diện tích' : h.k === 'nhom' ? ', theo loại công trình' : ''}</span></div>
    <div class="actions"><button class="btn" type="button" data-tpick="${esc(h.id)}">Tính mức phạt</button><button class="btn ghost" type="button" data-tnd="${esc(h.id)}">Nội dung hành vi</button><button class="btn ghost" type="button" data-tvb="${esc(h.id)}">Nguyên văn</button></div></article>` }).join('')
    : '<p class="hint">Không thấy hành vi nào trong bảng tính phạt khớp mô tả. Xem cột bên cạnh, hoặc mô tả cụ thể hơn: loại công trình, có giấy phép không, loại đất.</p>'}
  </section><section aria-label="Điều khoản nguyên văn"><h4>Điều khoản nguyên văn gần nhất</h4>
  ${rp === null ? '<p class="hint">Đang tải văn bản…</p>' : rp.length ? `<ul class="timpas">${rp.map(({ d }) => `<li><button type="button" data-g="${d.d}|${esc(d.n)}|${esc(d.k)}|${esc(d.p)}"><small>${NAMES[d.d]} · Điều ${esc(d.n)}${d.k ? ' · khoản ' + esc(d.k) : ''}${d.p ? ' · điểm ' + esc(d.p) : ''} – ${esc(d.at.slice(0, 60))}</small>${hlText(snippet(d.t, qf), qf)}${d.fine ? `<span class="fn"><b>Phạt ${money(d.fine[0])} – ${money(d.fine[1])}</b> · ${d.d === '339' ? 'mức của tổ chức, cá nhân = 1/2' : d.d === '123' ? 'mức của cá nhân, tổ chức ×2' : 'mức theo văn bản sửa đổi'}</span>` : ''}</button></li>`).join('')}</ul>` : '<p class="hint">Không thấy đoạn nào khớp.</p>'}
  </section></div>
  <p class="hint" style="margin-top:12px">Kết quả do máy so khớp chữ, chỉ để gợi ý. Chọn hành vi phải theo đúng tình tiết thực tế và đối chiếu nguyên văn trước khi lập biên bản. Đất đai tại phường: mức của Đ8, 9, 10, 12, 13 NĐ 123 được nhân 2 (phần tính phạt đã tự tính).</p>`;
  out._det = det;
}
window.QT_TIM = q => { const ex = expand(q), qf = feats(ex.text); return { qf, r: B.map(d => [d.h.id, +bm25(qf, d, idfB, avgB).toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 12) }; };
let tm = null;
$('#timQ').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 350); });
$('#timQ').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); });
$('#timGo').addEventListener('click', run);
const EX = ['Hộ ông A xây nhà 3 tầng không có giấy phép', 'Cơi nới ban công lấn ra không gian phía trước', 'Đổ đất san lấp ruộng lúa 80 m2 để làm nhà', 'Công ty để cát đá rơi vãi ra đường', 'Thi công làm nứt nhà bên cạnh', 'Xây tường rào bịt lối đi chung', 'Chặt cây xanh trên vỉa hè', 'Lấn chiếm đất công 40 m2 làm quán'];
$('#timEx').innerHTML = EX.map(t => `<button type="button">${esc(t)}</button>`).join('');
$('#timEx').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('#timQ').value = b.textContent; run(); });
$('#timOut').addEventListener('click', e => {
  const t = e.target, det = $('#timOut')._det || {};
  const pk = t.closest('[data-tpick]');
  if (pk) { Object.assign(QTP.S, det); QTP.pick(pk.dataset.tpick); return; }
  const nd = t.closest('[data-tnd]');
  if (nd) { const q = document.getElementById('ndQ'); if (q) { q.value = ''; q.dispatchEvent(new Event('input')); } const lv = document.getElementById('ndLv'); if (lv) { lv.value = ''; lv.dispatchEvent(new Event('change')); }
    const c = document.getElementById('nd-' + nd.dataset.tnd); if (c) { c.open = true; c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
  const vb = t.closest('[data-tvb]'); if (vb && window.VB_open) { VB_open(vb.dataset.tvb); return; }
  const g = t.closest('[data-g]'); if (g && window.VB_go) { const [d, n, k, p] = g.dataset.g.split('|'); VB_go(d, n, k, p); }
});
}
}
