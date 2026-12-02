#!/usr/bin/env python3
"""Chuyển dữ liệu lấy từ IOC Đà Nẵng (bản đồ số tổ dân phố phường Hòa Khánh) thành app/ioc_hk.json.

Cách dùng:  python3 tools/ioc_import.py <thư mục chứa dữ liệu thô> [app/ioc_hk.json]

Thư mục dữ liệu thô gồm các tệp JSON đặt tên theo truy vấn của trang IOC (tệp nào thiếu thì bỏ qua):
  todanphogeojson.json  todanpho.json  sudungdat.json  giaothong.json  diemngap.json  tainguyencoso.json
Mỗi tệp là phản hồi nguyên trạng ({"data": [...]}, FeatureCollection, mảng, hoặc chuỗi GeoJSON).

- Tự nhận tên trường; cắt theo ranh phường trong app/hoa_khanh.json.
- Bỏ mọi trường có thể là thông tin cá nhân (họ tên, điện thoại, chức vụ, email, CCCD).
"""
import json, re, sys, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PERSONAL = re.compile(r'(sdt|so_?dt|dien_?thoai|phone|mobile|ho_?ten|hoten|full_?name|to_?truong|to_?pho|truong_?(to|thon|khu|ban)|bi_?thu|lien_?he|email|cccd|cmnd|chuc_?vu|can_?bo|nguoi_)', re.I)


def load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return None


def unwrap(x):
    """Trả về danh sách bản ghi hoặc FeatureCollection từ phản hồi bất kỳ."""
    if x is None:
        return None
    if isinstance(x, str):
        try:
            return unwrap(json.loads(x))
        except ValueError:
            return None
    if isinstance(x, dict):
        if x.get('type') in ('FeatureCollection', 'Feature'):
            return x
        for k in ('data', 'result', 'rows', 'items', 'records'):
            if k in x:
                return unwrap(x[k])
        for k in ('Geojson', 'geojson', 'GeoJSON', 'geoJson', 'geometry_json'):
            if k in x:
                return unwrap(x[k])
        return [x]
    if isinstance(x, list):
        if len(x) == 1 and isinstance(x[0], dict):
            for k in ('Geojson', 'geojson', 'GeoJSON', 'geoJson'):
                if k in x[0]:
                    return unwrap(x[0][k])
        return x
    return None


def features(x):
    x = unwrap(x)
    if x is None:
        return []
    if isinstance(x, dict) and x.get('type') == 'FeatureCollection':
        return [f for f in x.get('features', []) if f.get('geometry')]
    if isinstance(x, dict) and x.get('type') == 'Feature':
        return [x]
    out = []
    for r in x if isinstance(x, list) else []:
        if isinstance(r, dict) and r.get('type') == 'Feature':
            out.append(r)
        elif isinstance(r, dict):
            for k in ('Geojson', 'geojson', 'geometry', 'geom', 'shape'):
                if k in r:
                    g = unwrap(r[k]) if isinstance(r[k], str) else r[k]
                    if isinstance(g, dict) and g.get('type') == 'FeatureCollection':
                        out += g.get('features', [])
                    elif isinstance(g, dict) and g.get('type') == 'Feature':
                        out.append(g)
                    elif isinstance(g, dict) and 'coordinates' in g:
                        out.append({'type': 'Feature', 'geometry': g, 'properties': {kk: vv for kk, vv in r.items() if kk != k}})
                    break
    return out


def pick(props, *pats):
    for pat in pats:
        for k, v in props.items():
            if PERSONAL.search(k):
                continue
            if re.fullmatch(pat, k, re.I) and v not in (None, ''):
                return v
    return None


def numv(v):
    if v is None:
        return None
    try:
        return float(str(v).replace(',', '.')) if not isinstance(v, (int, float)) else v
    except ValueError:
        return None


def coord(v, deg_digits):
    """IOC lưu tọa độ dạng chuỗi; chuỗi không có dấu chấm thì chèn sau 2 (vĩ độ) hoặc 3 (kinh độ) chữ số."""
    if v is None:
        return None
    s = str(v).strip().replace(',', '.')
    if s and '.' not in s and s.lstrip('-').isdigit() and len(s.lstrip('-')) > deg_digits:
        neg = s.startswith('-'); s = s.lstrip('-'); s = ('-' if neg else '') + s[:deg_digits] + '.' + s[deg_digits:]
    try:
        return float(s)
    except ValueError:
        return None


def rnd(c):
    if isinstance(c, (int, float)):
        return round(c, 6)
    return [rnd(x) for x in c]


def in_ring(x, y, r):
    o = False; j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i][0], r[i][1]; xj, yj = r[j][0], r[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            o = not o
        j = i
    return o


def ward():
    d = load(os.path.join(ROOT, 'app', 'hoa_khanh.json')) or {}
    c = (d.get('ranh') or {}).get('c')  # MultiPolygon: [[[ [lng, lat], ... ]]]
    return c or None


def inside_ward(polys, lng, lat, pad=0.0):
    if not polys:
        return True
    return any(in_ring(lng, lat, p[0]) for p in polys)


def centroid(g):
    pts = []
    def walk(c):
        if isinstance(c[0], (int, float)):
            pts.append(c)
        else:
            for x in c:
                walk(x)
    walk(g['coordinates'])
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


def clean(props, keep):
    return {k: v for k, v in keep.items() if v not in (None, '')}


def main():
    src = sys.argv[1]; dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'app', 'ioc_hk.json')
    W = ward()
    rd = lambda n: load(os.path.join(src, n + '.json'))
    out = {'nguon': 'IOC Đà Nẵng – Bản đồ số tổ dân phố phường Hòa Khánh (https://ioc.danang.gov.vn/hoakhanh)', 'ngay': datetime.date.today().strftime('%d/%m/%Y')}

    # Thống kê tổ dân phố (bảng) – nối vào vùng theo tên
    stats = {}
    for r in unwrap(rd('todanpho')) or []:
        if not isinstance(r, dict):
            continue
        ten = pick(r, r'ten.*to.*', r'to_?dan_?pho', r'ten', r'name', r'tdp')
        if ten:
            stats[str(ten).strip().lower()] = r

    tdp = []
    for f in features(rd('todanphogeojson')):
        p = f.get('properties') or {}
        ten = pick(p, r'ten.*to.*', r'to_?dan_?pho', r'ten_?tdp', r'ten', r'name', r'tdp', r'.*ten.*')
        s = stats.get(str(ten or '').strip().lower(), {})
        allp = {**s, **p}
        keep = {
            'ten': str(ten).strip() if ten else None,
            'dan_so': numv(pick(allp, r'thong_tin_co_so_dan_so', r'dan_?so', r'.*dan_?so.*', r'population')),
            'so_ho': numv(pick(allp, r'thong_tin_co_so_ho_gia_?dinh', r'so_?ho', r'.*ho_?gia_?dinh.*', r'households')),
            'ho_kd': numv(pick(allp, r'.*kinh_?doanh.*', r'ho_?kd')),
            'dtich': numv(pick(allp, r'dien_?tich.*', r'dtich.*', r'area')),
        }
        tdp.append({'type': 'Feature', 'geometry': {'type': f['geometry']['type'], 'coordinates': rnd(f['geometry']['coordinates'])}, 'properties': clean(p, keep)})

    sdd = []
    for f in features(rd('sudungdat')):
        p = f.get('properties') or {}; g = f['geometry']
        if g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        x, y = centroid(g)
        if not inside_ward(W, x, y):
            continue
        ma = pick(p, r'text', r'loai_?dat', r'ma_?dat', r'symbol', r'code', r'ma_?loai.*')
        keep = {'ma': str(ma).strip().upper() if ma else None, 'dtich': numv(pick(p, r'dien_?tich.*', r'shape_?area', r'area'))}
        sdd.append({'type': 'Feature', 'geometry': {'type': g['type'], 'coordinates': rnd(g['coordinates'])}, 'properties': clean(p, keep)})

    gt = []
    for f in features(rd('giaothong')):
        p = f.get('properties') or {}; g = f['geometry']
        if g['type'] not in ('LineString', 'MultiLineString'):
            continue
        x, y = centroid(g)
        if not inside_ward(W, x, y):
            continue
        keep = {'ten': pick(p, r'ten.*duong.*', r'ten', r'name', r'.*ten.*'), 'cap': pick(p, r'cap.*', r'loai.*', r'class', r'highway'),
                'toc_do': pick(p, r'toc_?do.*', r'.*speed.*', r'gioi_?han.*'), 'rong': pick(p, r'(be_?)?rong.*', r'width', r'mat_?cat.*')}
        gt.append({'type': 'Feature', 'geometry': {'type': g['type'], 'coordinates': rnd(g['coordinates'])}, 'properties': clean(p, keep)})

    def points(name, kind):
        res = []
        for r in unwrap(rd(name)) or []:
            if not isinstance(r, dict):
                continue
            if r.get('type') == 'Feature' and (r.get('geometry') or {}).get('type') == 'Point':
                lng, lat = r['geometry']['coordinates'][:2]; p = r.get('properties') or {}
            else:
                p = r
                lat = coord(pick(r, r'lat', r'latitude', r'vi_?do', r'vido', r'y'), 2)
                lng = coord(pick(r, r'lng', r'lon', r'long', r'longitude', r'kinh_?do', r'kinhdo', r'x'), 3)
            if lat is None or lng is None or not (15 < lat < 17 and 107 < lng < 109):
                continue
            if not inside_ward(W, lng, lat):
                continue
            item = {'lat': round(lat, 6), 'lng': round(lng, 6), 'ten': pick(p, r'ten.*', r'name', r'dia_?diem', r'vi_?tri', r'.*ten.*')}
            if kind == 'ngap':
                item['ghi'] = pick(p, r'muc_?ngap.*', r'do_?sau.*', r'ghi_?chu', r'mo_?ta')
            else:
                item['loai'] = pick(p, r'loai.*', r'nhom.*', r'type', r'category', r'phan_?loai')
            for k in list(item):
                if item[k] in (None, ''):
                    del item[k]
                elif isinstance(item[k], str) and PERSONAL.search(k):
                    del item[k]
            res.append(item)
        return res

    out['tdp'] = {'type': 'FeatureCollection', 'features': tdp}
    out['sdd'] = {'type': 'FeatureCollection', 'features': sdd}
    out['gt'] = {'type': 'FeatureCollection', 'features': gt}
    out['ngap'] = points('diemngap', 'ngap')
    out['tn'] = points('tainguyencoso', 'tn')
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f"Tổ dân phố {len(tdp)} · thửa sử dụng đất {len(sdd)} · đoạn đường {len(gt)} · điểm ngập {len(out['ngap'])} · tài nguyên {len(out['tn'])} → {dst} ({os.path.getsize(dst)//1024} KB)")


if __name__ == '__main__':
    main()
