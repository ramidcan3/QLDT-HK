/**
 * MÁY CHỦ WEB QUY TẮC PHƯỜNG HÒA KHÁNH (01/12/2026)
 * Vụ việc vi phạm trật tự xây dựng, hạ tầng, nhà ở, đất đai; nhiệm vụ; ảnh hiện trường.
 * Nền tảng: Google Apps Script gắn với 1 Google Sheet riêng; ảnh lưu trên Google Drive.
 * Tách hẳn khỏi bản đồ số TTQLHT: Sheet riêng, tài khoản riêng.
 *
 * Cài đặt (chi tiết trong HUONG_DAN.md):
 *  1. Tạo Google Sheet mới (ví dụ "Quy tac phuong Hoa Khanh") → Tiện ích mở rộng → Apps Script
 *     → xóa nội dung mẫu → dán toàn bộ file này → 💾 Lưu.
 *  2. Chọn hàm khoiTaoHeThong → ▶ Chạy (cấp quyền khi được hỏi).
 *  3. Quay lại Google Sheet → tải lại trang → menu "⚖ Quy tắc phường" → Thêm người dùng
 *     (hoặc nhập nhiều người vào trang TaoTaiKhoan rồi chọn "Tạo tài khoản từ trang TaoTaiKhoan").
 *  4. Triển khai → Tạo bản triển khai mới → Loại: Ứng dụng web
 *       Thực thi dưới quyền: Tôi | Người có quyền truy cập: Bất kỳ ai → Triển khai.
 *  5. Chép URL ứng dụng web (đuôi /exec) dán vào config.js trên GitHub.
 * Cập nhật về sau: dán đè file này → Triển khai → Quản lý bản triển khai → ✏️ → Phiên bản: Bản mới
 * → Triển khai (giữ nguyên URL /exec).
 *
 * Vai trò: can_bo (cán bộ), quan_ly (quản lý), admin (quản trị).
 */

var CFG = {
  VERSION: '1.1',
  TZ: 'Asia/Ho_Chi_Minh',
  SHEET_USER: 'NguoiDung',
  TOKEN_DAYS: 30,
  MAX_FAIL: 5,
  LOCK_MINUTES: 10
};
var VAI_TRO = ['can_bo', 'quan_ly', 'admin'];
var COLS_USER = ['ten_dang_nhap', 'ho_ten', 'don_vi', 'vai_tro', 'salt', 'mat_khau_hash', 'trang_thai', 'ngay_tao'];

// ======================= HTTP =======================
function doGet(e) {
  return handle_(function () {
    var p = (e && e.parameter) || {};
    if ((p.action || 'ping') === 'ping') return { ok: true, version: CFG.VERSION, time: nowIso_() };
    throw err_('UNKNOWN_ACTION', 'Thao tác không hợp lệ');
  });
}

function doPost(e) {
  return handle_(function () {
    var body;
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
    catch (x) { throw err_('BAD_JSON', 'Dữ liệu gửi lên không hợp lệ'); }
    var action = body.action;
    if (action === 'login') return login_(body.username, body.password);
    var user = auth_(body.token);
    if (action === 'me') return { ok: true, user: publicUser_(user) };
    if (String(action).indexOf('qt_') === 0) return quyTacPost_(user, body);
    throw err_('UNKNOWN_ACTION', 'Thao tác không hợp lệ');
  });
}

function handle_(fn) {
  var out;
  try { out = fn(); }
  catch (x) { out = { ok: false, code: x.code || 'SERVER_ERROR', message: x.code ? x.message : ('Lỗi máy chủ: ' + (x && x.message)) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function err_(code, message) { var e = new Error(message); e.code = code; return e; }

// ======================= ĐĂNG NHẬP, PHÂN QUYỀN =======================
function login_(username, password) {
  username = String(username || '').trim().toLowerCase();
  password = String(password || '');
  if (!username || !password) throw err_('BAD_LOGIN', 'Nhập tên đăng nhập và mật khẩu');
  var cache = CacheService.getScriptCache(), failKey = 'fail_' + username, fails = Number(cache.get(failKey) || 0);
  if (fails >= CFG.MAX_FAIL) throw err_('LOCKED', 'Sai mật khẩu quá ' + CFG.MAX_FAIL + ' lần. Thử lại sau ' + CFG.LOCK_MINUTES + ' phút.');
  var u = findUser_(username);
  // Lần đầu: chưa có quản trị viên nào → đăng nhập "admin" sẽ tạo tài khoản admin bằng mật khẩu vừa nhập.
  if (!u && username === 'admin' && !coQuanTri_()) {
    if (password.length < 6) throw err_('BAD_LOGIN', 'Lần đầu đăng nhập: đặt mật khẩu tối thiểu 6 ký tự');
    themNguoiDung('admin', password, 'Quản trị', 'Phường Hòa Khánh', 'admin');
    u = findUser_('admin');
  }
  if (!u || u.trang_thai !== 'hoat_dong' || hash_(u.salt, password) !== u.mat_khau_hash) {
    cache.put(failKey, String(fails + 1), CFG.LOCK_MINUTES * 60);
    throw err_('BAD_LOGIN', 'Sai tên đăng nhập hoặc mật khẩu');
  }
  cache.remove(failKey);
  var exp = Date.now() + CFG.TOKEN_DAYS * 86400000, payload = u.ten_dang_nhap + '|' + exp;
  return { ok: true, token: Utilities.base64EncodeWebSafe(payload) + '.' + sign_(payload), expires: new Date(exp).toISOString(), user: publicUser_(u) };
}
function auth_(token) {
  if (!token) throw err_('AUTH_REQUIRED', 'Cần đăng nhập để thực hiện thao tác này');
  var parts = String(token).split('.'), payload;
  try { payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString(); }
  catch (x) { throw err_('AUTH_INVALID', 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại'); }
  if (parts.length !== 2 || sign_(payload) !== parts[1]) throw err_('AUTH_INVALID', 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
  var bits = payload.split('|');
  if (Number(bits[1]) < Date.now()) throw err_('AUTH_EXPIRED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  var u = findUser_(bits[0]);
  if (!u || u.trang_thai !== 'hoat_dong') throw err_('AUTH_INVALID', 'Tài khoản không còn hoạt động');
  return u;
}
function sign_(payload) {
  var secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET');
  if (!secret) throw err_('NOT_SETUP', 'Hệ thống chưa được khởi tạo (chạy khoiTaoHeThong)');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
}
function hash_(salt, password) { return 'h' + Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + password, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function publicUser_(u) { return { username: u.ten_dang_nhap, ho_ten: u.ho_ten, don_vi: u.don_vi, vai_tro: u.vai_tro }; }
function isManager_(u) { return u.vai_tro === 'quan_ly' || u.vai_tro === 'admin'; }
function findUser_(username) {
  var rows = readSheet_(CFG.SHEET_USER, COLS_USER);
  for (var i = 0; i < rows.length; i++) if (String(rows[i].ten_dang_nhap).toLowerCase() === String(username).toLowerCase()) return rows[i];
  return null;
}

// ======================= SHEET, DRIVE TIỆN ÍCH =======================
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw err_('NOT_SETUP', 'Hệ thống chưa được khởi tạo (chạy hàm khoiTaoHeThong trong Apps Script)');
  return ss;
}
function sheet_(name, cols) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange(1, 1, 1000, cols.length).setNumberFormat('@'); }
  return sh;
}
function readSheet_(name, cols) {
  var sh = sheet_(name, cols), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, cols.length).getValues().map(function (row) {
    var o = {}; cols.forEach(function (c, i) { o[c] = row[i] instanceof Date ? row[i].toISOString() : String(row[i] === null || row[i] === undefined ? '' : row[i]); }); return o;
  });
}
function appendRow_(name, cols, obj) {
  var sh = sheet_(name, cols), rng = sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length);
  rng.setNumberFormat('@'); rng.setValues([cols.map(function (c) { return safe_(obj[c]); })]);
}
function safe_(v) { var s = v === undefined || v === null ? '' : String(v); return /^[=+\-@]/.test(s) ? "'" + s : s; } // chống chèn công thức
function str_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 300); }
function nowIso_() { return new Date().toISOString(); }
function parseJson_(s, fb) { try { var v = JSON.parse(s); return v === null || v === undefined ? fb : v; } catch (x) { return fb; } }
function getSubFolder_(root, name) { var it = root.getFoldersByName(name); return it.hasNext() ? it.next() : root.createFolder(name); }
function thumb_(id) { return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1000'; }

// ======================= VỤ VIỆC, NHIỆM VỤ, ẢNH =======================
var QT = {
  SH_VV: 'QT_VuViec', SH_NV: 'QT_NhiemVu', SH_LS: 'QT_LichSu',
  FOLDER: 'AnhQuyTac', MAX_ANH: 60, MAX_PHOTO: 8 * 1024 * 1024,
  TT: ['0', '1', '2'], TPL: ['gp', 'lun', 'chung']
};
var QT_COLS_VV = ['id', 'lat', 'lng', 'dia_chi', 'hanh_vi', 'ten_hanh_vi', 'can_cu', 'khung_phat', 'doi_tuong',
  'ngay_lap_bb', 'tinh_trang', 'ghi_chu', 'mau_quy_trinh', 'cac_buoc', 'anh',
  'nguoi_tao', 'ho_ten_nguoi_tao', 'thoi_gian_tao', 'nguoi_cap_nhat', 'ho_ten_nguoi_cap_nhat', 'thoi_gian_cap_nhat', 'da_xoa'];
var QT_COLS_NV = ['id', 'ten', 'noi_dung', 'han', 'phu_trach', 'tinh_trang', 'uu_tien', 'vu_viec', 'lat', 'lng',
  'nguoi_tao', 'ho_ten_nguoi_tao', 'thoi_gian_tao', 'nguoi_cap_nhat', 'ho_ten_nguoi_cap_nhat', 'thoi_gian_cap_nhat', 'da_xoa'];
var QT_COLS_LS = ['thoi_gian', 'loai', 'ma', 'nguoi', 'ho_ten', 'hanh_dong', 'truoc', 'sau'];

function quyTacPost_(user, body) {
  var a = String(body.action || '');
  if (a === 'qt_list') return qtList_();
  if (a === 'qt_vv_save') return qtVvSave_(user, body);
  if (a === 'qt_nv_save') return qtNvSave_(user, body);
  if (a === 'qt_upload') return qtUpload_(user, body);
  if (a === 'qt_history') return qtHistory_(user, body);
  if (['qt_vv_del', 'qt_nv_del', 'qt_photo_del'].indexOf(a) >= 0) {
    if (!isManager_(user)) throw err_('FORBIDDEN', 'Chỉ cán bộ quản lý hoặc quản trị viên được xóa');
    if (a === 'qt_vv_del') return qtDel_(user, QT.SH_VV, QT_COLS_VV, 'vv', body);
    if (a === 'qt_nv_del') return qtDel_(user, QT.SH_NV, QT_COLS_NV, 'nv', body);
    if (a === 'qt_photo_del') return qtPhotoDel_(user, body);
  }
  throw err_('UNKNOWN_ACTION', 'Thao tác quy tắc không hợp lệ');
}

// ---------- chuyển đổi bản ghi ----------
function qtVvClient_(r) {
  return {
    id: r.id, lat: Number(r.lat), lng: Number(r.lng), dc: r.dia_chi, hv: r.hanh_vi, hvT: r.ten_hanh_vi, cc: r.can_cu,
    khung: r.khung_phat, dtg: r.doi_tuong, ngay: r.ngay_lap_bb, tt: Number(r.tinh_trang || 0), ghi: r.ghi_chu,
    tpl: r.mau_quy_trinh, b: parseJson_(r.cac_buoc, {}),
    anh: parseJson_(r.anh, []).map(function (p) { p.thumb = thumb_(p.id); p.url = 'https://drive.google.com/file/d/' + p.id + '/view'; return p; }),
    tao: r.ho_ten_nguoi_tao || r.nguoi_tao, nguoi_tao: r.nguoi_tao, t: r.thoi_gian_tao, sua: r.thoi_gian_cap_nhat, sua_boi: r.ho_ten_nguoi_cap_nhat
  };
}
function qtNvClient_(r) {
  return {
    id: r.id, ten: r.ten, mt: r.noi_dung, han: r.han, ng: r.phu_trach, tt: Number(r.tinh_trang || 0), uu: r.uu_tien === '1' ? 1 : 0,
    vv: r.vu_viec, lat: r.lat === '' ? null : Number(r.lat), lng: r.lng === '' ? null : Number(r.lng),
    tao: r.ho_ten_nguoi_tao || r.nguoi_tao, nguoi_tao: r.nguoi_tao, t: r.thoi_gian_tao, sua: r.thoi_gian_cap_nhat
  };
}
function qtDate_(v) { v = str_(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
function qtNum_(v, lo, hi) { var n = Number(v); if (!isFinite(n) || n < lo || n > hi) throw err_('BAD_LOCATION', 'Tọa độ không hợp lệ'); return n.toFixed(6); }
function qtSteps_(b) {
  var out = {};
  if (!b || typeof b !== 'object') return out;
  Object.keys(b).slice(0, 20).forEach(function (k) {
    if (!/^[a-z]{1,8}$/.test(k)) return;
    var s = b[k] || {}, o = {};
    if (s.x) o.x = 1;
    if (qtDate_(s.d)) o.d = qtDate_(s.d);
    if (qtDate_(s.h)) o.h = qtDate_(s.h);
    if (s.g) o.g = str_(s.g, 500);
    out[k] = o;
  });
  return out;
}
function qtPhotos_(list) {
  var out = [];
  (Array.isArray(list) ? list : []).forEach(function (p) {
    var id = String((p && p.id) || '');
    if (!/^[\w-]{10,}$/.test(id)) return;
    out.push({ id: id, t: str_(p.t, 40), ten: str_(p.ten, 120), nguoi: str_(p.nguoi, 100) });
  });
  return out.slice(0, QT.MAX_ANH);
}
function qtFind_(sheet, cols, id) {
  var rows = readSheet_(sheet, cols);
  for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return { idx: i, row: rows[i] };
  return null;
}
function qtWrite_(sheet, cols, idx, row) {
  var rng = sheet_(sheet, cols).getRange(idx + 2, 1, 1, cols.length);
  rng.setNumberFormat('@');
  rng.setValues([cols.map(function (c) { return safe_(row[c]); })]);
}
function qtLog_(user, loai, ma, act, before, after) {
  var cut = function (o) { return o ? JSON.stringify(o).slice(0, 45000) : ''; };
  appendRow_(QT.SH_LS, QT_COLS_LS, { thoi_gian: nowIso_(), loai: loai, ma: ma, nguoi: user.ten_dang_nhap, ho_ten: user.ho_ten, hanh_dong: act, truoc: cut(before), sau: cut(after) });
}
function qtNewId_(prefix, sheet, cols) {
  var day = Utilities.formatDate(new Date(), CFG.TZ, 'yyyyMMdd');
  var p = prefix + '-' + day + '-', max = 0;
  readSheet_(sheet, cols).forEach(function (r) { if (String(r.id).indexOf(p) === 0) max = Math.max(max, Number(String(r.id).slice(p.length)) || 0); });
  return p + ('00' + (max + 1)).slice(-3);
}

// ---------- đọc ----------
function qtList_() {
  var vv = readSheet_(QT.SH_VV, QT_COLS_VV).filter(function (r) { return r.id && r.da_xoa !== 'co'; }).map(qtVvClient_);
  var nv = readSheet_(QT.SH_NV, QT_COLS_NV).filter(function (r) { return r.id && r.da_xoa !== 'co'; }).map(qtNvClient_);
  return { ok: true, vuviec: vv, nhiemvu: nv, serverTime: nowIso_() };
}
function qtHistory_(user, body) {
  var ma = str_(body.ma, 40);
  var rows = readSheet_(QT.SH_LS, QT_COLS_LS).filter(function (r) { return r.ma === ma; });
  return { ok: true, items: rows.slice(-100).reverse().map(function (r) { return { thoi_gian: r.thoi_gian, ho_ten: r.ho_ten || r.nguoi, hanh_dong: r.hanh_dong }; }) };
}

// ---------- vụ việc ----------
function qtVvSave_(user, body) {
  var d = body.data || {};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var id = str_(d.id, 40), f = id ? qtFind_(QT.SH_VV, QT_COLS_VV, id) : null;
    if (id && !f) throw err_('NOT_FOUND', 'Không tìm thấy vụ việc ' + id);
    var old = f ? f.row : null;
    if (old && old.da_xoa === 'co') throw err_('DELETED', 'Vụ việc đã bị xóa');
    if (old && old.nguoi_tao !== user.ten_dang_nhap && !isManager_(user) && !body.onlySteps) throw err_('FORBIDDEN', 'Chỉ người tạo, cán bộ quản lý hoặc quản trị viên được sửa vụ việc này');
    var now = nowIso_();
    var row = old ? JSON.parse(JSON.stringify(old)) : {
      id: qtNewId_('VV', QT.SH_VV, QT_COLS_VV), nguoi_tao: user.ten_dang_nhap, ho_ten_nguoi_tao: user.ho_ten, thoi_gian_tao: now, da_xoa: ''
    };
    if (!body.onlySteps) {
      row.lat = qtNum_(d.lat, 8, 24); row.lng = qtNum_(d.lng, 102, 118);
      row.dia_chi = str_(d.dc, 300); row.hanh_vi = str_(d.hv, 20); row.ten_hanh_vi = str_(d.hvT, 300); row.can_cu = str_(d.cc, 120);
      row.khung_phat = str_(d.khung, 80); row.doi_tuong = str_(d.dtg, 300); row.ngay_lap_bb = qtDate_(d.ngay); row.ghi_chu = str_(d.ghi, 3000);
      row.mau_quy_trinh = QT.TPL.indexOf(d.tpl) >= 0 ? d.tpl : 'chung';
    }
    row.tinh_trang = QT.TT.indexOf(String(d.tt)) >= 0 ? String(d.tt) : (row.tinh_trang || '0');
    row.cac_buoc = JSON.stringify(qtSteps_(d.b));
    var photos = qtPhotos_(d.anh);
    if (old) { var keep = {}; parseJson_(old.anh, []).forEach(function (p) { keep[p.id] = p; }); photos = photos.map(function (p) { return keep[p.id] || p; }); }
    row.anh = JSON.stringify(photos);
    row.nguoi_cap_nhat = user.ten_dang_nhap; row.ho_ten_nguoi_cap_nhat = user.ho_ten; row.thoi_gian_cap_nhat = now;
    if (f) qtWrite_(QT.SH_VV, QT_COLS_VV, f.idx, row); else appendRow_(QT.SH_VV, QT_COLS_VV, row);
    qtLog_(user, 'vv', row.id, old ? 'cap_nhat' : 'tao', old, row);
    return { ok: true, item: qtVvClient_(row) };
  } finally { lock.releaseLock(); }
}

// ---------- nhiệm vụ ----------
function qtNvSave_(user, body) {
  var d = body.data || {};
  if (!str_(d.ten, 300)) throw err_('BAD_DATA', 'Nhập tên nhiệm vụ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var id = str_(d.id, 40), f = id ? qtFind_(QT.SH_NV, QT_COLS_NV, id) : null;
    if (id && !f) throw err_('NOT_FOUND', 'Không tìm thấy nhiệm vụ ' + id);
    var old = f ? f.row : null, now = nowIso_();
    var row = old ? JSON.parse(JSON.stringify(old)) : { id: qtNewId_('NV', QT.SH_NV, QT_COLS_NV), nguoi_tao: user.ten_dang_nhap, ho_ten_nguoi_tao: user.ho_ten, thoi_gian_tao: now, da_xoa: '' };
    row.ten = str_(d.ten, 300); row.noi_dung = str_(d.mt, 3000); row.han = qtDate_(d.han); row.phu_trach = str_(d.ng, 150);
    row.tinh_trang = QT.TT.indexOf(String(d.tt)) >= 0 ? String(d.tt) : '0'; row.uu_tien = d.uu ? '1' : '';
    row.vu_viec = str_(d.vv, 40);
    row.lat = d.lat === null || d.lat === undefined || d.lat === '' ? '' : qtNum_(d.lat, 8, 24);
    row.lng = d.lng === null || d.lng === undefined || d.lng === '' ? '' : qtNum_(d.lng, 102, 118);
    row.nguoi_cap_nhat = user.ten_dang_nhap; row.ho_ten_nguoi_cap_nhat = user.ho_ten; row.thoi_gian_cap_nhat = now;
    if (f) qtWrite_(QT.SH_NV, QT_COLS_NV, f.idx, row); else appendRow_(QT.SH_NV, QT_COLS_NV, row);
    qtLog_(user, 'nv', row.id, old ? 'cap_nhat' : 'tao', old, row);
    return { ok: true, item: qtNvClient_(row) };
  } finally { lock.releaseLock(); }
}

// ---------- xóa (ẩn, giữ lại trong Sheet) ----------
function qtDel_(user, sheet, cols, loai, body) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var f = qtFind_(sheet, cols, str_(body.id, 40));
    if (!f) throw err_('NOT_FOUND', 'Không tìm thấy');
    var row = f.row; row.da_xoa = 'co'; row.nguoi_cap_nhat = user.ten_dang_nhap; row.ho_ten_nguoi_cap_nhat = user.ho_ten; row.thoi_gian_cap_nhat = nowIso_();
    qtWrite_(sheet, cols, f.idx, row);
    qtLog_(user, loai, row.id, 'xoa', null, { ly_do: str_(body.note, 500) });
    return { ok: true, id: row.id };
  } finally { lock.releaseLock(); }
}

// ---------- ảnh hiện trường ----------
function qtFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('QT_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) { } }
  var f = DriveApp.createFolder(QT.FOLDER);
  props.setProperty('QT_FOLDER_ID', f.getId());
  return f;
}
function qtUpload_(user, body) {
  var mime = String(body.mime || 'image/jpeg');
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(mime)) throw err_('BAD_PHOTO', 'Chỉ nhận file ảnh (JPEG, PNG, WEBP, HEIC)');
  var bytes;
  try { bytes = Utilities.base64Decode(String(body.data || '')); } catch (x) { throw err_('BAD_PHOTO', 'Dữ liệu ảnh bị lỗi'); }
  if (!bytes.length) throw err_('BAD_PHOTO', 'Ảnh rỗng');
  if (bytes.length > QT.MAX_PHOTO) throw err_('PHOTO_TOO_LARGE', 'Ảnh quá lớn (tối đa 8 MB)');
  var sub = getSubFolder_(qtFolder_(), str_(body.vvId, 40) || '_chua_gan');
  var name = Utilities.formatDate(new Date(), CFG.TZ, 'yyyyMMdd_HHmmss') + '_' + user.ten_dang_nhap + '_' + String(body.filename || 'anh.jpg').replace(/[^\w.\-]/g, '_');
  var file = sub.createFile(Utilities.newBlob(bytes, mime, name));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) { }
  var id = file.getId();
  return { ok: true, fileId: id, thumb: thumb_(id), url: 'https://drive.google.com/file/d/' + id + '/view' };
}
function qtPhotoDel_(user, body) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var f = qtFind_(QT.SH_VV, QT_COLS_VV, str_(body.id, 40));
    if (!f) throw err_('NOT_FOUND', 'Không tìm thấy vụ việc');
    var fid = String(body.fileId || ''), row = f.row, all = parseJson_(row.anh, []);
    var keep = all.filter(function (p) { return p.id !== fid; });
    if (keep.length === all.length) throw err_('NOT_FOUND', 'Ảnh không còn trong hồ sơ');
    row.anh = JSON.stringify(keep); row.thoi_gian_cap_nhat = nowIso_(); row.nguoi_cap_nhat = user.ten_dang_nhap; row.ho_ten_nguoi_cap_nhat = user.ho_ten;
    qtWrite_(QT.SH_VV, QT_COLS_VV, f.idx, row);
    try { DriveApp.getFileById(fid).setTrashed(true); } catch (x) { }
    qtLog_(user, 'vv', row.id, 'xoa_anh', null, { anh: fid });
    return { ok: true, item: qtVvClient_(row) };
  } finally { lock.releaseLock(); }
}

// ======================= QUẢN TRỊ (chạy trong Google Sheet) =======================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('⚖ Quy tắc phường')
    .addItem('1. Khởi tạo hệ thống', 'khoiTaoHeThong')
    .addItem('2. Thêm / đặt lại mật khẩu người dùng', 'menuThemNguoiDung')
    .addItem('3. Khóa / mở khóa người dùng', 'menuKhoaNguoiDung')
    .addItem('4. Tạo tài khoản từ trang TaoTaiKhoan', 'taoTaiKhoan')
    .addToUi();
}
function coQuanTri_() {
  return readSheet_(CFG.SHEET_USER, COLS_USER).some(function (r) { return r.vai_tro === 'admin' && r.trang_thai === 'hoat_dong'; });
}
/** Xóa tài khoản admin và mở khóa đăng nhập. Sau đó đăng nhập trên web bằng "admin" + mật khẩu mới để tạo lại. */
function datLaiQuanTri() {
  var sh = sheet_(CFG.SHEET_USER, COLS_USER), rows = readSheet_(CFG.SHEET_USER, COLS_USER), n = 0;
  for (var i = rows.length - 1; i >= 0; i--) if (rows[i].vai_tro === 'admin' || rows[i].ten_dang_nhap === 'admin') { sh.deleteRow(i + 2); n++; }
  CacheService.getScriptCache().remove('fail_admin');
  var msg = 'Đã xóa ' + n + ' tài khoản quản trị và mở khóa. Mở trang web, đăng nhập "admin" với mật khẩu mới (tối thiểu 6 ký tự) để tạo lại.';
  Logger.log(msg); try { SpreadsheetApp.getUi().alert(msg); } catch (x) { }
  return msg;
}
function khoiTaoHeThong() {
  var props = PropertiesService.getScriptProperties(), ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (x) { ss = null; }
  var oldId = props.getProperty('SHEET_ID');
  if (!ss && oldId) { try { ss = SpreadsheetApp.openById(oldId); } catch (x) { ss = null; } }
  if (!ss) ss = SpreadsheetApp.create('Quy tac phuong Hoa Khanh');
  props.setProperty('SHEET_ID', ss.getId());
  if (!props.getProperty('TOKEN_SECRET')) props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  sheet_(CFG.SHEET_USER, COLS_USER); sheet_(QT.SH_VV, QT_COLS_VV); sheet_(QT.SH_NV, QT_COLS_NV); sheet_(QT.SH_LS, QT_COLS_LS);
  var tk = sheet_(SHEET_TAO, COLS_TAO);
  if (tk.getLastRow() < 2) tk.getRange(2, 1, 1, COLS_TAO.length).setValues([['vi_du.canbo', '(nhập mật khẩu)', 'Nguyễn Văn A', 'Phường Hòa Khánh', 'can_bo', '← Dòng mẫu: sửa lại hoặc xóa đi']]);
  var msg = 'ĐÃ KHỞI TẠO XONG.\nBảng dữ liệu: ' + ss.getUrl() + '\nThư mục ảnh trên Google Drive: ' + qtFolder_().getUrl();
  Logger.log(msg); try { SpreadsheetApp.getUi().alert(msg); } catch (x) { }
  return msg;
}
var SHEET_TAO = 'TaoTaiKhoan';
var COLS_TAO = ['ten_dang_nhap', 'mat_khau', 'ho_ten', 'don_vi', 'vai_tro', 'ket_qua'];
function taoTaiKhoan() {
  var sh = sheet_(SHEET_TAO, COLS_TAO), rows = readSheet_(SHEET_TAO, COLS_TAO), log = [];
  rows.forEach(function (r, i) {
    if (!r.ten_dang_nhap || !r.mat_khau || r.mat_khau === '(nhập mật khẩu)' || r.mat_khau === '(đã mã hóa, đã xóa)') return;
    var kq; try { kq = themNguoiDung(r.ten_dang_nhap, r.mat_khau, r.ho_ten, r.don_vi, String(r.vai_tro).trim()); } catch (x) { kq = 'LỖI: ' + x.message; }
    if (kq.indexOf('LỖI') !== 0) sh.getRange(i + 2, 2).setValue('(đã mã hóa, đã xóa)');
    sh.getRange(i + 2, 6).setValue(kq); log.push(kq);
  });
  var msg = log.length ? log.join('\n') : 'Chưa có dòng nào cần tạo. Nhập tên đăng nhập và mật khẩu vào trang TaoTaiKhoan.';
  Logger.log(msg); try { SpreadsheetApp.getUi().alert(msg); } catch (x) { }
  return msg;
}
/** Tạo hoặc đặt lại mật khẩu người dùng. Vai trò: can_bo, quan_ly, admin. */
function themNguoiDung(tenDangNhap, matKhau, hoTen, donVi, vaiTro) {
  tenDangNhap = String(tenDangNhap || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(tenDangNhap)) throw new Error('Tên đăng nhập 3–30 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch');
  if (String(matKhau || '').length < 6) throw new Error('Mật khẩu tối thiểu 6 ký tự');
  if (VAI_TRO.indexOf(vaiTro) < 0) throw new Error('Vai trò phải là: can_bo, quan_ly hoặc admin');
  var sh = sheet_(CFG.SHEET_USER, COLS_USER), rows = readSheet_(CFG.SHEET_USER, COLS_USER), salt = Utilities.getUuid();
  var rec = { ten_dang_nhap: tenDangNhap, ho_ten: hoTen || tenDangNhap, don_vi: donVi || '', vai_tro: vaiTro, salt: salt, mat_khau_hash: hash_(salt, matKhau), trang_thai: 'hoat_dong', ngay_tao: nowIso_() };
  for (var i = 0; i < rows.length; i++) if (rows[i].ten_dang_nhap === tenDangNhap) { sh.getRange(i + 2, 1, 1, COLS_USER.length).setValues([COLS_USER.map(function (c) { return safe_(rec[c]); })]); return 'Đã cập nhật người dùng ' + tenDangNhap; }
  appendRow_(CFG.SHEET_USER, COLS_USER, rec);
  return 'Đã tạo người dùng ' + tenDangNhap;
}
function menuThemNguoiDung() {
  var ui = SpreadsheetApp.getUi();
  var ask = function (t) { var r = ui.prompt(t, ui.ButtonSet.OK_CANCEL); if (r.getSelectedButton() !== ui.Button.OK) throw new Error('Đã hủy'); return r.getResponseText().trim(); };
  try {
    var u = ask('Tên đăng nhập (không dấu, ví dụ: nva.quytac):'), p = ask('Mật khẩu (tối thiểu 6 ký tự):'), h = ask('Họ và tên:'), d = ask('Đơn vị (ví dụ: Phường Hòa Khánh):'), v = ask('Vai trò: gõ  can_bo  hoặc  quan_ly  hoặc  admin');
    ui.alert(themNguoiDung(u, p, h, d, v));
  } catch (x) { ui.alert(String(x.message || x)); }
}
function menuKhoaNguoiDung() {
  var ui = SpreadsheetApp.getUi(), r = ui.prompt('Tên đăng nhập cần khóa/mở khóa:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var name = r.getResponseText().trim().toLowerCase(), sh = sheet_(CFG.SHEET_USER, COLS_USER), rows = readSheet_(CFG.SHEET_USER, COLS_USER);
  for (var i = 0; i < rows.length; i++) if (rows[i].ten_dang_nhap === name) {
    var nv = rows[i].trang_thai === 'hoat_dong' ? 'khoa' : 'hoat_dong';
    sh.getRange(i + 2, COLS_USER.indexOf('trang_thai') + 1).setValue(nv);
    ui.alert('Người dùng ' + name + ': ' + (nv === 'khoa' ? 'đã khóa' : 'đã mở khóa')); return;
  }
  ui.alert('Không tìm thấy người dùng ' + name);
}
/** Đặt lại mật khẩu admin: sửa MAT_KHAU rồi chọn hàm này, bấm ▷ Chạy. Không cần triển khai lại. */
function DAT_MAT_KHAU_ADMIN() {
  var MAT_KHAU = '123456';   // ← SỬA MẬT KHẨU Ở ĐÂY (tối thiểu 6 ký tự), rồi chạy hàm này
  Logger.log(themNguoiDung('admin', MAT_KHAU, 'Quản trị', 'Phường Hòa Khánh', 'admin'));
  CacheService.getScriptCache().remove('fail_admin');
  var u = findUser_('admin');
  Logger.log(u && u.trang_thai === 'hoat_dong' && hash_(u.salt, MAT_KHAU) === u.mat_khau_hash ? 'KIỂM TRA: mật khẩu admin khớp, đã mở khóa. Bảng: ' + ss_().getUrl() : 'KIỂM TRA: LỖI - không đọc lại được tài khoản admin');
}
