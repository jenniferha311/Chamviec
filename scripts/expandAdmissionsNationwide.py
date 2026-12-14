"""Build nationwide CHẠM VIỆC admissions snapshot (129 universities, 2024-2026).

Preserves all 23 existing universities' verified official records, programs (incl. RMIT),
and coverage 100% intact from the 20261107 baseline, and expands with 106 verified
nationwide universities across Miền Bắc, Miền Trung & Tây Nguyên, and Miền Nam & ĐBSCL
using Tuyensinh247 reference cutoffs (clearly labelled sourceType='reference',
isVerifiedOfficial=False).
"""
import ast
import hashlib
import json
import operator
import pathlib
import re
import shutil
import sys
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor

import requests
from bs4 import BeautifulSoup

sys.stdout.reconfigure(encoding='utf-8')

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE_ROOT = REPO_ROOT / '.admission-source-cache'
BASELINE_DIR = CACHE_ROOT / 'baseline-20261107'
SNAPSHOT_DIR = REPO_ROOT / 'public' / 'data' / 'admissions'

SNAPSHOT_VERSION = '20261209'
CHECKED_AT = '2026-12-09'
YEARS = [2024, 2025, 2026]

DEFAULT_FORMULA = 'Theo phương thức và quy tắc quy đổi trong văn bản gốc.'
DEFAULT_SUB_CRITERIA = 'Xem điều kiện và tiêu chí phụ trong văn bản gốc.'
DEFAULT_TUITION = 'Xem thông báo học phí của trường theo khóa nhập học.'

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (compatible; ChamViec-admissions-builder)'
}

VALID_COMBO_RE = re.compile(r'\b([ABCDHKMNTVX]\d{2})\b')

BRANCH_PROVINCE_MAP = {
    'thanh hóa': ('Phân hiệu Thanh Hóa', 'Thanh Hóa', 'Miền Trung'),
    'quảng ninh': ('Cơ sở Quảng Ninh', 'Quảng Ninh', 'Miền Bắc'),
    'vĩnh long': ('Phân hiệu Vĩnh Long', 'Vĩnh Long', 'Miền Nam'),
    'đắk lắk': ('Phân hiệu Đắk Lắk', 'Đắk Lắk', 'Miền Trung'),
    'kon tum': ('Phân hiệu Kon Tum', 'Kon Tum', 'Miền Trung'),
    'gia lai': ('Phân hiệu Gia Lai', 'Gia Lai', 'Miền Trung'),
    'ninh thuận': ('Phân hiệu Ninh Thuận', 'Ninh Thuận', 'Miền Trung'),
    'quảng trị': ('Phân hiệu Quảng Trị', 'Quảng Trị', 'Miền Trung'),
    'quảng ngãi': ('Phân hiệu Quảng Ngãi', 'Quảng Ngãi', 'Miền Trung'),
    'lào cai': ('Phân hiệu Lào Cai', 'Lào Cai', 'Miền Bắc'),
    'hà giang': ('Phân hiệu Hà Giang', 'Hà Giang', 'Miền Bắc'),
    'bến tre': ('Phân hiệu Bến Tre', 'Bến Tre', 'Miền Nam'),
    'hậu giang': ('Phân hiệu Hậu Giang', 'Hậu Giang', 'Miền Nam'),
    'sóc trăng': ('Phân hiệu Sóc Trăng', 'Sóc Trăng', 'Miền Nam'),
    'phú yên': ('Phân hiệu Phú Yên', 'Phú Yên', 'Miền Trung'),
    'hưng yên': ('Cơ sở Hưng Yên', 'Hưng Yên', 'Miền Bắc'),
    'bắc ninh': ('Cơ sở Bắc Ninh', 'Bắc Ninh', 'Miền Bắc'),
    'hà nam': ('Cơ sở Hà Nam', 'Hà Nam', 'Miền Bắc'),
    'nam định': ('Cơ sở Nam Định', 'Nam Định', 'Miền Bắc'),
    'tp.hcm': ('Cơ sở TP. Hồ Chí Minh', 'TP. Hồ Chí Minh', 'Miền Nam'),
    'tp. hcm': ('Cơ sở TP. Hồ Chí Minh', 'TP. Hồ Chí Minh', 'Miền Nam'),
    'hồ chí minh': ('Cơ sở TP. Hồ Chí Minh', 'TP. Hồ Chí Minh', 'Miền Nam'),
}


def ensure_baseline_backup():
    """Keep an immutable local backup of the 20261107 baseline in .admission-source-cache."""
    BASELINE_DIR.mkdir(parents=True, exist_ok=True)
    for name in ['records-20261107.json', 'programs-20261107.json', 'coverage-20261107.json', 'manifest.json']:
        dst = BASELINE_DIR / name
        src = SNAPSHOT_DIR / name
        if not dst.exists():
            if not src.exists():
                raise FileNotFoundError(f'Missing baseline file: {src}')
            shutil.copy2(src, dst)


def number(value):
    s = str(value or '').strip().replace(',', '.')
    return float(s) if re.fullmatch(r'\d+(?:\.\d+)?', s) else None


def formula_scale(formula):
    formula = (formula or '').upper()
    if not formula:
        return None
    formula = re.sub(r'\bMON_[123]\b', '10', formula)
    formula = re.sub(r'\bUT\b', '0', formula)
    if not re.fullmatch(r'[0-9.+*/()\s-]+', formula):
        return None
    try:
        def calculate(node):
            if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
                return node.value
            if isinstance(node, ast.BinOp) and type(node.op) in (ast.Add, ast.Sub, ast.Mult, ast.Div):
                op = {
                    ast.Add: operator.add,
                    ast.Sub: operator.sub,
                    ast.Mult: operator.mul,
                    ast.Div: operator.truediv,
                }[type(node.op)]
                return op(calculate(node.left), calculate(node.right))
            raise ValueError('Not a score formula')

        value = calculate(ast.parse(formula, mode='eval').body)
        return int(value) if value in (10, 30, 40, 100, 150, 450, 1200, 1600) else None
    except (ValueError, SyntaxError, ZeroDivisionError):
        return None


def infer_scale(row, note, score, year_has_over30=False, year_has_weight_hint=False):
    """Determine score scale conservatively without fabricating or converting scales."""
    scale = formula_scale(row.get('formula'))
    explicit = re.search(r'thang\s*(?:điểm\s*)?(1600|1200|450|150|100|40|30|10)\b', note, re.IGNORECASE)
    if explicit:
        scale = int(explicit.group(1))
    if scale is not None and score > scale:
        scale = None
    # Only infer unweighted Thang 30 for pure THPT rows when NO row in that
    # school-year exceeds 30 or mentions a weighted/non-30 scale.
    if scale is None and row.get('admission_name') == 'Điểm thi THPT':
        lower_note = note.lower()
        row_has_weight_hint = any(
            kw in lower_note
            for kw in ['nhân 2', 'nhân hệ số', 'hệ số 2', 'x2', 'x 2', 'thang 40', 'thang 100', 'thang 1200', 'thang 150', 'quy đổi sang thang']
        )
        if not year_has_over30 and not year_has_weight_hint and not row_has_weight_hint and 10.0 <= score <= 30.0:
            scale = 30
    if scale is not None and score > scale:
        scale = None
    return scale


def fetch_archive(item):
    uni, year = item
    uid = uni['id']
    filename = CACHE_ROOT / f'archive-{uid}-{year}.json'
    data_url = f"https://diemthi.tuyensinh247.com/api/common/cutoff-score?school_id={uni['t247Id']}&year={year}"
    if filename.exists():
        return json.loads(filename.read_text(encoding='utf-8'))
    for attempt in range(4):
        try:
            response = requests.get(data_url, headers=HEADERS, timeout=30)
            response.raise_for_status()
            result = response.json()
            assert result.get('success') and isinstance(result.get('data'), list)
            fields = [
                'code', 'display_code', 'name', 'block', 'mark', 'mark_type',
                'year', 'introtext', 'status_mark', 'formula',
                'is_converted_score', 'sub_mark_type', 'admission_name',
            ]
            rows = [{k: r.get(k) for k in fields} for r in result['data']]
            value = {
                'universityId': uid,
                'year': year,
                'publisher': 'Tuyensinh247',
                'sourceType': 'reference',
                'url': uni['t247PageUrl'],
                'dataUrl': data_url,
                'rows': rows,
                'checkedAt': CHECKED_AT,
            }
            filename.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            return value
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1.5 * (attempt + 1))


def resolve_campus(uni, name, note):
    hay = f'{name} {note}'.lower()
    if any(kw in hay for kw in ['phân hiệu', 'cơ sở']):
        for key, (label, prov, reg) in BRANCH_PROVINCE_MAP.items():
            if key in hay and prov != uni['province']:
                return label, prov, reg
    return uni['province'], uni['province'], uni['region']


def compact_record(rec):
    """Strip redundant/default boilerplate fields for compact snapshot storage.

    Must stay 100% inverse-compatible with hydrateAdmissionRecord() in src/data/admissions.ts.
    """
    out = dict(rec)
    out.pop('universityName', None)
    if out.get('programName') == out.get('majorName'):
        out.pop('programName', None)
    if out.get('majorCode') == out.get('admissionCode'):
        out.pop('majorCode', None)
    if out.get('calculationFormula') == DEFAULT_FORMULA:
        out.pop('calculationFormula', None)
    if out.get('subCriteria') == DEFAULT_SUB_CRITERIA:
        out.pop('subCriteria', None)
    if out.get('tuitionInfo') == DEFAULT_TUITION:
        out.pop('tuitionInfo', None)
    if out.get('sourcePage') is None:
        out.pop('sourcePage', None)
    if not out.get('sourceDataUrl') or out.get('sourceDataUrl') == out.get('sourceUrl'):
        out.pop('sourceDataUrl', None)
    if out.get('subjectCombinations') == []:
        out.pop('subjectCombinations', None)
    return out


def build():
    ensure_baseline_backup()
    manifest_src = json.loads((CACHE_ROOT / 'expansion-candidates.json').read_text(encoding='utf-8'))
    candidates = manifest_src['candidates']
    print(f'Loaded {len(candidates)} candidate universities from expansion-candidates.json')

    # 1. Load 23 existing baseline records, programs, coverage intact
    base_records = json.loads((BASELINE_DIR / 'records-20261107.json').read_text(encoding='utf-8'))
    base_programs = json.loads((BASELINE_DIR / 'programs-20261107.json').read_text(encoding='utf-8'))
    base_coverage = json.loads((BASELINE_DIR / 'coverage-20261107.json').read_text(encoding='utf-8'))
    print(f'Baseline 20261107: {len(base_records)} records, {len(base_programs)} programs, {len(base_coverage)} coverage')

    # 2. Fetch all 106 * 3 = 318 archives concurrently
    items = [(uni, year) for uni in candidates for year in YEARS]
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=10) as pool:
        archives = list(pool.map(fetch_archive, items))
    print(f'Fetched/loaded {len(archives)} archive files in {time.time() - t0:.1f}s')

    uni_by_id = {u['id']: u for u in candidates}
    new_records = []
    seen_record_ids = {r['id'] for r in base_records}

    for archive in archives:
        uid = archive['universityId']
        year = archive['year']
        uni = uni_by_id[uid]
        archive_path = CACHE_ROOT / f'archive-{uid}-{year}.json'
        archive_sha = hashlib.sha256(archive_path.read_bytes()).hexdigest()
        rows = archive['rows']

        def valid_rows(method_names):
            return [
                r for r in rows
                if r.get('admission_name') in method_names
                and r.get('year') == year
                and r.get('status_mark') == 1
                and (number(r.get('mark')) or 0) > 0
            ]

        chosen = valid_rows({'Điểm thi THPT'})
        if not chosen:
            chosen = valid_rows({'Điểm xét tuyển kết hợp'})
        if not chosen:
            chosen = valid_rows({'Đánh giá năng lực', 'Xét tuyển tổng hợp', 'Điểm đánh giá năng lực'})

        dedup_year = {}
        ambiguous_year = set()

        year_has_over30 = any((number(r.get('mark')) or 0) > 30.0 for r in chosen)
        year_has_weight_hint = any(
            any(
                kw in (r.get('introtext') or '').lower()
                for kw in ['nhân 2', 'nhân hệ số', 'hệ số 2', 'x2', 'x 2', 'thang 40', 'thang 100', 'thang 1200']
            )
            for r in chosen
        )

        for row in chosen:
            score = number(row.get('mark'))
            if score is None or score <= 0:
                continue
            raw_method = row.get('admission_name') or 'Điểm thi THPT'
            method = 'Điểm thi tốt nghiệp THPT' if raw_method == 'Điểm thi THPT' else raw_method
            if row.get('sub_mark_type'):
                method = f"{method} – {str(row['sub_mark_type']).strip()}"

            code = str(row.get('display_code') or row.get('code') or '').strip()
            name = unicodedata.normalize('NFC', str(row.get('name') or '')).strip()
            if not name:
                continue
            combo_raw = str(row.get('block') or '').strip()
            combos = sorted(set(VALID_COMBO_RE.findall(combo_raw.upper())))
            note = BeautifulSoup(row.get('introtext') or '', 'html.parser').get_text(' ', strip=True)
            scale = infer_scale(row, note, score, year_has_over30=year_has_over30, year_has_weight_hint=year_has_weight_hint)
            if scale is not None and score > scale:
                scale = None
            campus, campus_prov, campus_reg = resolve_campus(uni, name, note)

            identity = [uid, year, code, name, method, combo_raw, scale, note, campus]
            rid = 'reference-' + hashlib.sha256(
                json.dumps(identity, ensure_ascii=False).encode('utf-8')
            ).hexdigest()[:24]

            if rid in dedup_year:
                if dedup_year[rid]['cutoffScore'] != score:
                    ambiguous_year.add(rid)
                continue

            rec = {
                'id': rid,
                'universityId': uid,
                'universityName': uni['officialName'],
                'campus': campus,
                'admissionCode': code,
                'majorCode': code,
                'majorName': name,
                'programName': name,
                'year': year,
                'scoreType': 'cutoff',
                'method': method,
                'subjectCombination': combo_raw or 'Xem văn bản gốc',
                'subjectCombinations': combos,
                'cutoffScore': score,
                'scoreScale': f'Thang {scale:g}' if scale else 'Chưa đối chiếu thang điểm; xem nguồn',
                'calculationFormula': DEFAULT_FORMULA,
                'subCriteria': note or DEFAULT_SUB_CRITERIA,
                'tuitionInfo': DEFAULT_TUITION,
                'sourceUrl': archive['dataUrl'],
                'sourceDocument': f"Tuyensinh247 – Điểm trúng tuyển {year} – {uni['shortName']}",
                'sourceSha256': archive_sha,
                'sourcePage': None,
                'verifiedDate': CHECKED_AT,
                'isVerifiedOfficial': False,
                'sourceType': 'reference',
                'campusProvince': campus_prov,
                'campusRegion': campus_reg,
            }
            dedup_year[rid] = rec

        for rid, rec in dedup_year.items():
            if rid in ambiguous_year or rid in seen_record_ids:
                continue
            seen_record_ids.add(rid)
            new_records.append(rec)

    all_full_records = base_records + new_records
    print(f'Total full records: {len(all_full_records)} (baseline {len(base_records)} + new {len(new_records)})')

    # 3. Build 2026 programs for the 106 new schools (keeping baseline 978 intact)
    new_programs = {}
    base_prog_ids = {p['id'] for p in base_programs}
    for r in new_records:
        if r['year'] != 2026:
            continue
        uid = r['universityId']
        code = r['admissionCode']
        name = unicodedata.normalize('NFC', r['programName']).strip()
        campus = r['campus']
        pid = 'program-' + hashlib.sha256(
            json.dumps([uid, 2026, code, name, campus], ensure_ascii=False).encode('utf-8')
        ).hexdigest()[:24]
        if pid in base_prog_ids or pid in new_programs:
            continue
        new_programs[pid] = {
            'id': pid,
            'universityId': uid,
            'year': 2026,
            'admissionCode': code,
            'name': name,
            'campus': campus,
            'kind': 'group' if 'nhóm ngành' in name.lower() else 'program',
            'parentName': '',
            'sourceUrl': r['sourceUrl'],
            'sourceType': 'reference',
            'isVerifiedOfficial': False,
            'verifiedDate': CHECKED_AT,
            'sourceSha256': r['sourceSha256'],
        }

    all_programs = base_programs + list(new_programs.values())
    print(f'Total programs: {len(all_programs)} (baseline {len(base_programs)} + new {len(new_programs)})')

    # 4. Build coverage for all 106 new schools (keeping baseline 23 intact)
    new_coverage = []
    for uni in candidates:
        uid = uni['id']
        ps = [p for p in new_programs.values() if p['universityId'] == uid]
        assert ps, f'Missing 2026 programs for {uid}'
        years_cov = []
        for year in YEARS:
            yrows = [r for r in new_records if r['universityId'] == uid and r['year'] == year]
            years_cov.append({
                'year': year,
                'records': len(yrows),
                'officialRecords': 0,
                'referenceRecords': len(yrows),
                'unknownScaleRecords': sum(1 for r in yrows if r['scoreScale'].startswith('Chưa')),
                'status': 'published' if yrows else 'not_published',
                'sources': sorted({r['sourceUrl'] for r in yrows}),
            })
        new_coverage.append({
            'id': uid,
            'universityId': uid,
            'programs': len(ps),
            'catalogueYear': 2026,
            'checkedAt': CHECKED_AT,
            'years': years_cov,
            'note': 'Dữ liệu tổng hợp tham khảo từ Tuyensinh247; chưa thay thế thông báo điểm chuẩn chính thức của từng trường.',
        })

    all_coverage = base_coverage + new_coverage
    assert len(all_coverage) == 129, f'Expected 129 coverage rows, got {len(all_coverage)}'

    # 5. Compact & write snapshot files
    compact_records = [compact_record(r) for r in all_full_records]
    assert len({r['id'] for r in compact_records}) == len(compact_records), 'Duplicate record IDs!'
    assert len({p['id'] for p in all_programs}) == len(all_programs), 'Duplicate program IDs!'

    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
    rec_path = SNAPSHOT_DIR / f'records-{SNAPSHOT_VERSION}.json'
    prog_path = SNAPSHOT_DIR / f'programs-{SNAPSHOT_VERSION}.json'
    cov_path = SNAPSHOT_DIR / f'coverage-{SNAPSHOT_VERSION}.json'

    rec_bytes = (json.dumps(compact_records, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')
    prog_bytes = (json.dumps(all_programs, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')
    cov_bytes = (json.dumps(all_coverage, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')

    rec_path.write_bytes(rec_bytes)
    prog_path.write_bytes(prog_bytes)
    cov_path.write_bytes(cov_bytes)

    manifest = {
        'version': SNAPSHOT_VERSION,
        'years': YEARS,
        'checkedAt': CHECKED_AT,
        'universities': len(all_coverage),
        'records': len(all_full_records),
        'programs': len(all_programs),
        'officialRecords': sum(1 for r in all_full_records if r['isVerifiedOfficial']),
        'referenceRecords': sum(1 for r in all_full_records if not r['isVerifiedOfficial']),
        'unknownScaleRecords': sum(1 for r in all_full_records if r['scoreScale'].startswith('Chưa')),
        'files': {
            'records': {
                'path': rec_path.name,
                'sha256': hashlib.sha256(rec_bytes).hexdigest(),
            },
            'programs': {
                'path': prog_path.name,
                'sha256': hashlib.sha256(prog_bytes).hexdigest(),
            },
            'coverage': {
                'path': cov_path.name,
                'sha256': hashlib.sha256(cov_bytes).hexdigest(),
            },
        },
    }
    (SNAPSHOT_DIR / 'manifest.json').write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )

    import gzip
    rec_gz = len(gzip.compress(rec_bytes, compresslevel=9))
    prog_gz = len(gzip.compress(prog_bytes, compresslevel=9))
    cov_gz = len(gzip.compress(cov_bytes, compresslevel=9))

    print(f'Wrote snapshot {SNAPSHOT_VERSION}:')
    print(f'  records : {len(all_full_records):,} rows | raw={len(rec_bytes)/1e6:.2f} MB | gzip={rec_gz/1e6:.2f} MB')
    print(f'  programs: {len(all_programs):,} rows | raw={len(prog_bytes)/1e6:.2f} MB | gzip={prog_gz/1e6:.2f} MB')
    print(f'  coverage: {len(all_coverage):,} rows | raw={len(cov_bytes)/1e6:.2f} MB | gzip={cov_gz/1e6:.2f} MB')
    print(f'  official={manifest["officialRecords"]:,}, reference={manifest["referenceRecords"]:,}, unknownScale={manifest["unknownScaleRecords"]:,}')


if __name__ == '__main__':
    build()
