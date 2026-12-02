// =====================================================================
// LỚP DỮ LIỆU THAM KHẢO TỪ IOC ĐÀ NẴNG – BẢN ĐỒ SỐ TỔ DÂN PHỐ PHƯỜNG HÒA KHÁNH (02/12/2026)
// Đọc app/ioc_hk.json (tạo bằng tools/ioc_import.py). Không có tệp thì trang chạy như cũ.
// Lớp: Tổ dân phố, Sử dụng đất, Giao thông (IOC), Điểm ngập, Tài nguyên cơ sở.
// window.QT_IOC.at(lat, lng) → { tdp, ma, dat } để ghi vào vụ việc.
// Không chứa thông tin cá nhân (tên, số điện thoại cán bộ tổ dân phố).
// =====================================================================
{
const LAND = {
  ODT: ['Đất ở đô thị', '#e53935'], ONT: ['Đất ở nông thôn', '#ef6c6c'],
  LUC: ['Đất chuyên trồng lúa', '#fff176'], LUK: ['Đất trồng lúa còn lại', '#fff59d'], LUA: ['Đất trồng lúa', '#fff176'],
  BHK: ['Đất bằng trồng cây hằng năm khác', '#ffe082'], NHK: ['Đất nương rẫy trồng cây hằng năm khác', '#ffe082'], HNK: ['Đất trồng cây hằng năm khác', '#ffe082'],
  CLN: ['Đất trồng cây lâu năm', '#c5e1a5'], RSX: ['Đất rừng sản xuất', '#66bb6a'], RPH: ['Đất rừng phòng hộ', '#43a047'], RDD: ['Đất rừng đặc dụng', '#2e7d32'],
  NTS: ['Đất nuôi trồng thủy sản', '#81d4fa'], NKH: ['Đất nông nghiệp khác', '#dce775'],
  TSC: ['Đất xây dựng trụ sở cơ quan', '#f48fb1'], DTS: ['Đất trụ sở tổ chức sự nghiệp', '#f48fb1'], CQP: ['Đất quốc phòng', '#8d6e63'], CAN: ['Đất an ninh', '#a1887f'],
  DGD: ['Đất cơ sở giáo dục', '#ffab91'], DYT: ['Đất cơ sở y tế', '#ff8a80'], DVH: ['Đất cơ sở văn hóa', '#ffcc80'], DTT: ['Đất cơ sở thể dục thể thao', '#a5d6a7'], DXH: ['Đất cơ sở dịch vụ xã hội', '#ffcc80'],
  SKK: ['Đất khu công nghiệp', '#b39ddb'], SKN: ['Đất cụm công nghiệp', '#b39ddb'], SKC: ['Đất cơ sở sản xuất phi nông nghiệp', '#ce93d8'], TMD: ['Đất thương mại, dịch vụ', '#f06292'], SKS: ['Đất cho hoạt động khoáng sản', '#bcaaa4'], SKX: ['Đất sản xuất vật liệu xây dựng', '#bcaaa4'],
  DGT: ['Đất giao thông', '#bdbdbd'], DTL: ['Đất thủy lợi', '#4fc3f7'], DNL: ['Đất công trình năng lượng', '#ffb74d'], DBV: ['Đất công trình bưu chính, viễn thông', '#ffb74d'], DCH: ['Đất chợ', '#f06292'],
  DKV: ['Đất khu vui chơi, giải trí công cộng', '#aed581'], DSH: ['Đất sinh hoạt cộng đồng', '#ffcc80'], DRA: ['Đất bãi thải, xử lý chất thải', '#90a4ae'], DDT: ['Đất có di tích lịch sử - văn hóa', '#d7ccc8'],
  TON: ['Đất tôn giáo', '#ce93d8'], TIN: ['Đất tín ngưỡng', '#ce93d8'], NTD: ['Đất nghĩa trang, nghĩa địa', '#9e9e9e'],
  SON: ['Đất sông, ngòi, kênh, rạch, suối', '#29b6f6'], MNC: ['Đất có mặt nước chuyên dùng', '#4dd0e1'], PNK: ['Đất phi nông nghiệp khác', '#e0e0e0'],
  BCS: ['Đất bằng chưa sử dụng', '#eeeeee'], DCS: ['Đất đồi núi chưa sử dụng', '#e0e0e0'], NCS: ['Núi đá không có rừng cây', '#d6d6d6']
};
const NHOM_NN = /^(LUC|LUK|LUA|BHK|NHK|HNK|CLN|RSX|RPH|RDD|NTS|NKH)$/;
const landName = m => (LAND[m] || [m ? 'Mã ' + m : 'Không rõ'])[0];
const landColor = m => (LAND[m] || [0, '#cfd8dc'])[1];
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === '' || v == null || isNaN(v)) ? '–' : Number(v).toLocaleString('vi-VN');

function inRing(x, y, r) { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; }
function inGeom(lng, lat, g) {
  if (!g) return false;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.some(p => inRing(lng, lat, p[0]) && !p.slice(1).some(h => inRing(lng, lat, h)));
}
function bboxOf(g) { let a = [180, 90, -180, -90]; const walk = c => { if (typeof c[0] === 'number') { a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])]; } else c.forEach(walk); }; walk(g.coordinates); return a; }

let D = null; const IDX = { tdp: [], sdd: [] };
window.QT_IOC = {
  ready: false, landName, NHOM_NN,
  at(lat, lng) {
    if (!D) return null;
    const hit = list => list.find(f => lng >= f.b[0] && lng <= f.b[2] && lat >= f.b[1] && lat <= f.b[3] && inGeom(lng, lat, f.g));
    const t = hit(IDX.tdp), s = hit(IDX.sdd);
    return { tdp: t ? t.p.ten : '', ma: s ? s.p.ma : '', dat: s ? landName(s.p.ma) : '' };
  },
  html(lat, lng) {
    const r = this.at(lat, lng); if (!r || (!r.tdp && !r.ma)) return '';
    const nn = r.ma && NHOM_NN.test(r.ma);
    return `<p class="iocinfo">${r.tdp ? `Tổ dân phố: <b>${esc(r.tdp)}</b>` : ''}${r.tdp && r.ma ? ' · ' : ''}${r.ma ? `Loại đất: <b>${esc(r.ma)}</b> – ${esc(r.dat)}` : ''}${nn ? '<br><span class="iocwarn">Đất nông nghiệp: xây dựng trên đất này xét thêm hành vi chuyển mục đích (Đ8, Đ10 NĐ 123).</span>' : ''}<small>Theo bản đồ IOC Đà Nẵng, chỉ để tham khảo – đối chiếu hồ sơ địa chính.</small></p>`;
  }
};

const st = document.createElement('style');
st.textContent = `.iocinfo{margin:8px 0;padding:8px 10px;border-radius:10px;background:var(--soft);font-size:14px;line-height:1.5}
.iocinfo small{display:block;color:var(--mute);font-size:12px;margin-top:2px}.iocwarn{color:var(--red);font-weight:500}
.ioclbl{background:none;border:0;box-shadow:none;font:700 11px/1.1 "Be Vietnam Pro",sans-serif;color:#5b3fc4;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;white-space:nowrap}
.ioclbl::before{display:none}
.iocsrc{font-size:11px}`;
document.head.appendChild(st);

function start() {
  const Q = window.QT_MAP; if (!Q || !window.L) return setTimeout(start, 200);
  const { map, ctrl } = Q;
  fetch('app/ioc_hk.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
    D = j;
    const L_TDP = L.layerGroup(), L_SDD = L.layerGroup(), L_GT = L.layerGroup(), L_NGAP = L.layerGroup(), L_TN = L.layerGroup();
    // Tổ dân phố
    (j.tdp && j.tdp.features || []).forEach(f => {
      const p = f.properties || {}; IDX.tdp.push({ p, g: f.geometry, b: bboxOf(f.geometry) });
      const lay = L.geoJSON(f, { style: { color: '#5b3fc4', weight: 1.5, dashArray: '4 3', fillOpacity: .04, fillColor: '#5b3fc4' } });
      lay.bindPopup(`<b>${esc(p.ten)}</b><br>Dân số: ${num(p.dan_so)} · Số hộ: ${num(p.so_ho)}${p.ho_kd != null ? '<br>Hộ kinh doanh: ' + num(p.ho_kd) : ''}${p.dtich != null ? '<br>Diện tích: ' + num(p.dtich) + (p.dtich_dv ? ' ' + esc(p.dtich_dv) : '') : ''}<br><small class="iocsrc">Nguồn: IOC Đà Nẵng</small>`);
      lay.bindTooltip(esc(p.ten), { permanent: true, direction: 'center', className: 'ioclbl' });
      lay.addTo(L_TDP);
    });
    // Sử dụng đất
    (j.sdd && j.sdd.features || []).forEach(f => {
      const p = f.properties || {}; IDX.sdd.push({ p, g: f.geometry, b: bboxOf(f.geometry) });
      L.geoJSON(f, { style: { color: landColor(p.ma), weight: .6, fillColor: landColor(p.ma), fillOpacity: .45 } })
        .bindPopup(`<b>${esc(p.ma)}</b> – ${esc(landName(p.ma))}${p.dtich ? '<br>Diện tích: ' + num(p.dtich) + ' m²' : ''}<br><small class="iocsrc">Nguồn: IOC Đà Nẵng – tham khảo</small>`).addTo(L_SDD);
    });
    // Giao thông
    (j.gt && j.gt.features || []).forEach(f => {
      const p = f.properties || {};
      L.geoJSON(f, { style: { color: '#ef6c00', weight: 3, opacity: .85 } })
        .bindPopup(`<b>${esc(p.ten || 'Đường')}</b>${p.cap ? '<br>Cấp: ' + esc(p.cap) : ''}${p.toc_do ? '<br>Tốc độ: ' + esc(p.toc_do) + ' km/h' : ''}${p.rong ? '<br>Rộng: ' + esc(p.rong) + ' m' : ''}<br><small class="iocsrc">Nguồn: IOC Đà Nẵng</small>`).addTo(L_GT);
    });
    // Điểm ngập, tài nguyên
    (j.ngap || []).forEach(d => L.circleMarker([d.lat, d.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#0277bd', fillOpacity: 1 }).bindPopup(`<b>Điểm ngập</b><br>${esc(d.ten || '')}${d.ghi ? '<br>' + esc(d.ghi) : ''}`).addTo(L_NGAP));
    (j.tn || []).forEach(d => L.circleMarker([d.lat, d.lng], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#00897b', fillOpacity: 1 }).bindPopup(`<b>${esc(d.ten || '')}</b>${d.loai ? '<br>' + esc(d.loai) : ''}`).addTo(L_TN));
    const add = (n, lay, on) => { if (!lay.getLayers().length) return; ctrl.addOverlay(lay, n); if (on) lay.addTo(map); };
    add('Tổ dân phố (IOC)', L_TDP, true); add('Sử dụng đất (IOC)', L_SDD, false); add('Giao thông (IOC)', L_GT, false); add('Điểm ngập (IOC)', L_NGAP, false); add('Tài nguyên cơ sở (IOC)', L_TN, false);
    // Nhãn tổ dân phố chỉ hiện khi phóng to
    const lbl = () => { const z = map.getZoom(); L_TDP.eachLayer(l => { const t = l.getTooltip && l.getTooltip(); if (t) { if (z >= 15) l.openTooltip(); else l.closeTooltip(); } }); };
    map.on('zoomend', lbl); lbl();
    map.attributionControl.addAttribution('Tổ dân phố, sử dụng đất: <a href="https://ioc.danang.gov.vn/hoakhanh" target="_blank" rel="noopener">IOC Đà Nẵng</a>' + (j.ngay ? ' (' + esc(j.ngay) + ')' : ''));
    window.QT_IOC.ready = true;
    document.dispatchEvent(new Event('qt-ioc-ready'));
  }).catch(() => { });
}
start();
}
