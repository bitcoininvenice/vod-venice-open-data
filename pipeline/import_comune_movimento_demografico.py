#!/usr/bin/env python3
"""
VOD - Venice Open Data
Pipeline: movimento demografico ufficiale del Comune di Venezia:
  1. Matrice origine-destinazione dei cambi di quartiere interni al Comune (2015-2025)
  2. Immigrati ed emigrati 2025 per fascia d'età (5 anni), zona e provenienza/destinazione
     (Tutte, Estero, Italia, Veneto, Provincia di Venezia)
  3. Serie storica 2000-2025 del saldo naturale (nati/decessi) e saldo migratorio (immigrati/emigrati)

Fonte: Comune di Venezia – Servizio Statistica e Ricerca (Anagrafe Comunale),
https://www.comune.venezia.it/it/content/movimento-demografico
Output: web/src/data/comune-movimento-demografico.json
Uso: python import_comune_movimento_demografico.py
"""

from __future__ import annotations

import io
import json
import logging
import math
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from vod_http import fetch_bytes, fetch_text

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_FILE = os.path.join(BASE_DIR, "..", "web", "src", "data", "comune-movimento-demografico.json")
PUBLIC_DATA_DIR = os.path.join(BASE_DIR, "..", "web", "public", "data")
MAP_OUT_FILE = os.path.join(PUBLIC_DATA_DIR, "movimento-map.json")

GRID_W = 26194
GRID_H = 38701
GRID_FRAME = (12.135, 12.47, 45.205, 45.555)

# Finestra Mercatore 1:1 per la mappa dei flussi (copre tutti gli 11 nodi: Terraferma + Centro Storico + Laguna)
MOV_W = 760
MOV_H = 700
MOV_LAT_MIN = 45.265
MOV_LAT_MAX = 45.525
_MOV_KM_H = (MOV_LAT_MAX - MOV_LAT_MIN) * 111.139
_MOV_LON_SPAN = (MOV_W / (MOV_H / _MOV_KM_H)) / (111.32 * math.cos(math.radians(45.40)))
_MOV_LON_MID = 12.305
MOV_FRAME = (
    _MOV_LON_MID - _MOV_LON_SPAN / 2,
    _MOV_LON_MID + _MOV_LON_SPAN / 2,
    MOV_LAT_MIN,
    MOV_LAT_MAX,
)

BASE_SITE = "https://www.comune.venezia.it"
MOVIMENTO_URL = f"{BASE_SITE}/it/content/movimento-demografico"
TASSO_URL = f"{BASE_SITE}/it/content/tasso"
IMMIGRAZIONE_URL = f"{BASE_SITE}/it/content/immigrazione"
EMIGRAZIONE_URL = f"{BASE_SITE}/it/content/emigrazione"
INTERNI_URL = f"{BASE_SITE}/it/content/movimenti-interni-al-comune"
NATURALE_URL = f"{BASE_SITE}/it/content/movimento-naturale"

NS = {
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}
ATTR_COL_REP = f"{{{NS['table']}}}number-columns-repeated"
ATTR_ROW_REP = f"{{{NS['table']}}}number-rows-repeated"
ATTR_VAL = f"{{{NS['office']}}}value"
ATTR_SHEET_NAME = f"{{{NS['table']}}}name"

# Nodi geografici per la mappa dei flussi interni (Q1+Q2 aggregati in "centro-storico")
FLOW_NODES = [
    {"id": "centro-storico", "name": "Centro Storico", "zone": "centre", "quarters": [1, 2], "lat": 45.4378, "lon": 12.3326},
    {"id": "lido", "name": "Lido", "zone": "estuary", "quarters": [3], "lat": 45.4050, "lon": 12.3690},
    {"id": "pellestrina", "name": "Pellestrina", "zone": "estuary", "quarters": [4], "lat": 45.2800, "lon": 12.3060},
    {"id": "murano", "name": "Murano e S. Erasmo", "zone": "estuary", "quarters": [5], "lat": 45.4585, "lon": 12.3560},
    {"id": "burano", "name": "Burano e Mazzorbo", "zone": "estuary", "quarters": [6], "lat": 45.4855, "lon": 12.4170},
    {"id": "favaro", "name": "Favaro e Campalto", "zone": "mainland", "quarters": [8], "lat": 45.5070, "lon": 12.2880},
    {"id": "carpenedo", "name": "Carpenedo e Bissuola", "zone": "mainland", "quarters": [9], "lat": 45.5060, "lon": 12.2480},
    {"id": "mestre", "name": "Mestre Centro", "zone": "mainland", "quarters": [10], "lat": 45.4900, "lon": 12.2380},
    {"id": "zelarino", "name": "Zelarino e Cipressina", "zone": "mainland", "quarters": [11], "lat": 45.5050, "lon": 12.2030},
    {"id": "chirignago", "name": "Chirignago e Gazzera", "zone": "mainland", "quarters": [12], "lat": 45.4850, "lon": 12.1980},
    {"id": "marghera", "name": "Marghera e Malcontenta", "zone": "mainland", "quarters": [13], "lat": 45.4660, "lon": 12.2160},
]
QUARTER_TO_NODE = {q: n["id"] for n in FLOW_NODES for q in n["quarters"]}
QUARTER_ORDER = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13]

ORIGIN_SHEETS = [
    ("all", "TUTTE"),
    ("abroad", "ESTERO"),
    ("italy", "ITALIA"),
    ("region", "REGIONE"),
    ("province", "PROVINCIA"),
]


def parse_ods_sheets(ods_bytes: bytes, max_cols: int = 120) -> dict[str, list[list[str]]]:
    with zipfile.ZipFile(io.BytesIO(ods_bytes)) as zf:
        root = ET.fromstring(zf.read("content.xml"))
    sheets: dict[str, list[list[str]]] = {}
    for table in root.findall(".//table:table", NS):
        name = table.attrib.get(ATTR_SHEET_NAME, "")
        rows: list[list[str]] = []
        for row_el in table.findall("table:table-row", NS):
            row_rep = int(row_el.attrib.get(ATTR_ROW_REP, "1"))
            if row_rep > 40:
                continue
            vals: list[str] = []
            for cell in row_el.findall("table:table-cell", NS):
                col_rep = int(cell.attrib.get(ATTR_COL_REP, "1"))
                v = cell.attrib.get(ATTR_VAL)
                if v is None:
                    v = " ".join("".join(p.itertext()) for p in cell.findall("text:p", NS)).strip()
                else:
                    v = v.strip()
                if col_rep > 30 and not v:
                    break
                remaining = max_cols - len(vals)
                if remaining <= 0:
                    break
                vals.extend([v] * min(col_rep, remaining))
            while vals and vals[-1] == "":
                vals.pop()
            if any(vals):
                for _ in range(row_rep):
                    rows.append(list(vals))
        sheets[name] = rows
    return sheets


def to_int(value: str | None) -> int:
    if value is None:
        return 0
    s = value.strip()
    if not s or s in ("-", "–", "..."):
        return 0
    if re.fullmatch(r"-?\d+(?:\.\d{3})+", s):
        return int(s.replace(".", ""))
    if re.fullmatch(r"-?\d+(?:[.,]\d+)?", s):
        return int(round(float(s.replace(",", "."))))
    return 0


def first_ods_link(page_url: str, keyword: str | None = None) -> str:
    html = fetch_text(page_url, retries=2)
    links = re.findall(r'href=["\']([^"\']+\.ods)["\']', html, re.IGNORECASE)
    for raw in links:
        full = urllib.parse.urljoin(page_url, raw)
        if keyword is None or keyword.lower() in full.lower():
            return full
    raise ValueError(f"Nessun file .ods trovato in {page_url}")


def discover_internal_year_pages(min_year: int = 2007) -> list[tuple[int, str]]:
    html = fetch_text(INTERNI_URL, retries=2)
    found: dict[int, str] = {}
    for href, txt in re.findall(r'href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', html, re.IGNORECASE | re.DOTALL):
        clean = re.sub(r"<[^>]+>", "", txt).strip().lower()
        m = re.search(r"movimenti interni.*?(\d{4})", clean)
        if m:
            yr = int(m.group(1))
            if yr >= min_year:
                found[yr] = urllib.parse.urljoin(INTERNI_URL, href)
    return sorted(found.items())


def discover_internal_sex_ods(page_url: str) -> dict[str, str]:
    """Trova i 3 file .ods (total=T16, m=T14, f=T15) nella pagina annuale dei movimenti interni."""
    html = fetch_text(page_url, retries=2)
    out: dict[str, str] = {}
    for href, txt in re.findall(r'href=["\']([^"\']+\.ods)["\'][^>]*>(.*?)</a>', html, re.IGNORECASE | re.DOTALL):
        full = urllib.parse.urljoin(page_url, href)
        low_u = urllib.parse.unquote(full).lower()
        low_t = re.sub(r"<[^>]+>", "", txt).strip().lower()
        if "t16" in low_u or "maschi e femmine" in low_u or "totale" in low_t:
            out["all"] = full
        elif "t14" in low_u or ("maschi" in low_u and "femmine" not in low_u) or "maschi" in low_t:
            out["m"] = full
        elif "t15" in low_u or ("femmine" in low_u and "maschi" not in low_u) or "femmine" in low_t:
            out["f"] = full
    return out


def _extract_matrix_counts(ods_bytes: bytes) -> tuple[dict[tuple[str, str], int], int, int] | None:
    """
    Estrae i conteggi grezzi (orig_node, dest_node) -> count da una matrice 12x12 cambi quartiere:
      - Righe con row[0] in QUARTER_ORDER e row[1] testuale = DESTINAZIONE
      - Colonne 2..13 = PROVENIENZA (ordine QUARTER_ORDER: 1,2,3,4,5,6,8,9,10,11,12,13)
    Compatibile con tutti gli anni 2007-2025 (sia con sia senza intestazione numerica).
    """
    sheets = parse_ods_sheets(ods_bytes, max_cols=30)
    first_sheet = next(iter(sheets.values()), [])
    if not first_sheet:
        return None

    flows: dict[tuple[str, str], int] = {}
    q1_to_q2 = 0
    q2_to_q1 = 0
    matched_rows = 0

    for row in first_sheet:
        if len(row) < 14:
            continue
        dest_q = to_int(row[0])
        if dest_q not in QUARTER_TO_NODE:
            continue
        name_cell = row[1].strip()
        if not name_cell or re.fullmatch(r"\d+", name_cell):
            continue
        matched_rows += 1
        dest_node = QUARTER_TO_NODE[dest_q]
        for idx, orig_q in enumerate(QUARTER_ORDER):
            val = to_int(row[2 + idx])
            if val <= 0:
                continue
            orig_node = QUARTER_TO_NODE[orig_q]
            if orig_q == 1 and dest_q == 2:
                q1_to_q2 += val
                continue
            if orig_q == 2 and dest_q == 1:
                q2_to_q1 += val
                continue
            if orig_node == dest_node:
                continue
            flows[(orig_node, dest_node)] = flows.get((orig_node, dest_node), 0) + val

    if matched_rows < 10 or not flows:
        return None
    return flows, q1_to_q2, q2_to_q1


def parse_internal_year(
    year: int,
    urls: dict[str, str],
) -> dict | None:
    """Scarica e unisce Totale (T16), Maschi (T14) e Femmine (T15) per un anno."""
    all_url = urls.get("all")
    if not all_url:
        return None
    res_all = _extract_matrix_counts(fetch_bytes(all_url, retries=2))
    if not res_all:
        return None
    flows_all, q12_all, q21_all = res_all

    flows_m: dict[tuple[str, str], int] = {}
    flows_f: dict[tuple[str, str], int] = {}
    q12_m = q21_m = q12_f = q21_f = 0

    if "m" in urls:
        res_m = _extract_matrix_counts(fetch_bytes(urls["m"], retries=2))
        if res_m:
            flows_m, q12_m, q21_m = res_m
    if "f" in urls:
        res_f = _extract_matrix_counts(fetch_bytes(urls["f"], retries=2))
        if res_f:
            flows_f, q12_f, q21_f = res_f

    all_keys = set(flows_all.keys()) | set(flows_m.keys()) | set(flows_f.keys())
    edges = []
    total_moves = 0
    total_m = 0
    total_f = 0
    for orig, dest in all_keys:
        cnt = flows_all.get((orig, dest), 0)
        mv = flows_m.get((orig, dest), 0)
        fv = flows_f.get((orig, dest), 0)
        if cnt <= 0:
            cnt = mv + fv
        if cnt <= 0:
            continue
        edges.append({"from": orig, "to": dest, "count": cnt, "m": mv, "f": fv})
        total_moves += cnt
        total_m += mv
        total_f += fv

    edges.sort(key=lambda e: -e["count"])
    return {
        "year": year,
        "fileUrl": all_url,
        "totalInterNodeMoves": total_moves,
        "totalMaleMoves": total_m,
        "totalFemaleMoves": total_f,
        "withinHistoricCentre": {
            "q1ToQ2": q12_all,
            "q2ToQ1": q21_all,
            "q1ToQ2M": q12_m,
            "q2ToQ1M": q21_m,
            "q1ToQ2F": q12_f,
            "q2ToQ1F": q21_f,
        },
        "edges": edges,
    }


def parse_age_migration(imm_bytes: bytes, emi_bytes: bytes) -> dict:
    """
    Estrae i flussi 2025 per fascia d'età (5 anni), zona e origine/destinazione
    dai 5 fogli (TUTTE, ESTERO, ITALIA, REGIONE, PROVINCIA).
    """
    imm_sheets = parse_ods_sheets(imm_bytes, max_cols=30)
    emi_sheets = parse_ods_sheets(emi_bytes, max_cols=30)

    def extract_sheet(rows: list[list[str]]) -> tuple[list[str], dict[str, list[int]]]:
        bands: list[str] = []
        acc: dict[str, list[int]] = {
            "historicCentre": [],
            "estuary": [],
            "mainland": [],
            "municipality": [],
        }
        current_band: str | None = None
        band_vals = {"historicCentre": 0, "estuary": 0, "mainland": 0, "municipality": 0}

        def flush():
            nonlocal current_band, band_vals
            if current_band is not None:
                bands.append(current_band)
                for k in acc:
                    acc[k].append(band_vals[k])
                current_band = None
                band_vals = {"historicCentre": 0, "estuary": 0, "mainland": 0, "municipality": 0}

        for row in rows:
            if len(row) < 24:
                continue
            first = row[0].strip().lower()
            sex = row[1].strip().lower()
            if first == "totale":
                flush()
                break
            if sex not in ("femmine", "maschi"):
                continue
            if first:
                flush()
                # Normalizza etichetta fascia d'età
                if "fino" in first:
                    current_band = "0–4"
                elif "oltre" in first or "90" in first:
                    current_band = "90+"
                else:
                    current_band = first.replace("-", "–")
            if current_band is None:
                continue
            # Colonne 20=Centro Storico, 21=Estuario, 22=Terraferma, 23=Totale Comune
            band_vals["historicCentre"] += to_int(row[20])
            band_vals["estuary"] += to_int(row[21])
            band_vals["mainland"] += to_int(row[22])
            band_vals["municipality"] += to_int(row[23])
        flush()
        return bands, acc

    age_bands: list[str] = []
    by_origin: dict[str, dict] = {}

    for key, sheet_name in ORIGIN_SHEETS:
        imm_rows = imm_sheets.get(sheet_name) or []
        emi_rows = emi_sheets.get(sheet_name) or []
        bands_i, imm_acc = extract_sheet(imm_rows)
        bands_e, emi_acc = extract_sheet(emi_rows)
        if not age_bands and bands_i:
            age_bands = bands_i
        if bands_i != bands_e:
            logging.warning("Fasce d'età diverse sul foglio %s: %d vs %d", sheet_name, len(bands_i), len(bands_e))
        by_origin[key] = {
            zone: {
                "immigrants": imm_acc[zone],
                "emigrants": emi_acc[zone],
                "totalImmigrants": sum(imm_acc[zone]),
                "totalEmigrants": sum(emi_acc[zone]),
                "net": sum(imm_acc[zone]) - sum(emi_acc[zone]),
            }
            for zone in ("historicCentre", "estuary", "mainland", "municipality")
        }

    return {"ageBands": age_bands, "byOrigin": by_origin}


def parse_balance_series(ods_bytes: bytes) -> tuple[list[int], dict[str, list[dict]]]:
    """
    Estrae le serie 2000-2025 per Centro Storico, Estuario, Terraferma e Totale Comune
    da B02_T23 (saldo naturale) o B02_T24 (saldo migratorio).
    Ogni anno occupa 3 colonne: [pos, neg, saldo].
    """
    sheets = parse_ods_sheets(ods_bytes, max_cols=110)
    rows = next(iter(sheets.values()), [])
    if len(rows) < 5:
        raise ValueError("File saldo storico troppo corto")

    # Estrai gli anni dall'intestazione (es. 'Anno 2000', 'Anno 2001', ...)
    years: list[int] = []
    for row in rows[:4]:
        found = [int(m.group(1)) for cell in row for m in [re.search(r"(\d{4})", cell)] if m and 1990 <= int(m.group(1)) <= 2050]
        if len(found) >= 10:
            years = found
            break
    if not years:
        raise ValueError("Anni non trovati nel file saldo storico")

    zone_map = {
        "centro storico": "historicCentre",
        "estuario": "estuary",
        "terraferma": "mainland",
        "totale comune": "municipality",
    }
    out: dict[str, list[dict]] = {}

    for row in rows:
        if len(row) < 5:
            continue
        # Il nome zona può stare in col 0 (es. ESTUARIO, TERRAFERMA) oppure col 1 (es. ZONE | CENTRO STORICO, '' | TOTALE COMUNE)
        c0 = row[0].strip().lower()
        c1 = row[1].strip().lower()
        zone_key = None
        data_start = 2
        if c0 in zone_map:
            zone_key = zone_map[c0]
            data_start = 1
        elif c1 in zone_map:
            zone_key = zone_map[c1]
            data_start = 2
        if not zone_key:
            continue

        series: list[dict] = []
        for idx, yr in enumerate(years):
            base = data_start + idx * 3
            if base + 2 >= len(row):
                break
            pos = to_int(row[base])
            neg = to_int(row[base + 1])
            bal = to_int(row[base + 2])
            series.append({"year": yr, "in": pos, "out": neg, "balance": bal})
        out[zone_key] = series

    return years, out


def _find_land_hi() -> str | None:
    if not os.path.isdir(PUBLIC_DATA_DIR):
        return None
    matches = sorted(f for f in os.listdir(PUBLIC_DATA_DIR) if f.startswith("land-hi-") and f.endswith(".json"))
    return os.path.join(PUBLIC_DATA_DIR, matches[-1]) if matches else None


def _simplify_ring(coords: list[int], min_dist_sq: float) -> list[int]:
    if len(coords) <= 8:
        return coords
    out = [coords[0], coords[1]]
    lx, ly = coords[0], coords[1]
    for i in range(2, len(coords) - 2, 2):
        x, y = coords[i], coords[i + 1]
        if (x - lx) ** 2 + (y - ly) ** 2 >= min_dist_sq:
            out.extend((x, y))
            lx, ly = x, y
    out.extend((coords[-2], coords[-1]))
    return out if len(out) >= 6 else coords


def build_movement_map() -> dict | None:
    """Costruisce la geometria reale OSM (terraferma + isole della laguna) in proiezione Mercatore 1:1."""
    land_path = _find_land_hi()
    if not land_path:
        logging.warning("land-hi-*.json non trovato: movimento-map.json non rigenerato")
        return None

    with open(land_path, encoding="utf-8") as f:
        land_hi = json.load(f)

    glon0, glon1, glat0, glat1 = GRID_FRAME
    lon0, lon1, lat0, lat1 = MOV_FRAME

    def proj(lon: float, lat: float) -> tuple[int, int]:
        x = int(round(((lon - lon0) / (lon1 - lon0)) * MOV_W))
        y = int(round(((lat1 - lat) / (lat1 - lat0)) * MOV_H))
        return x, y

    land_polys: list[list[list[int]]] = []
    for poly in land_hi:
        outer = poly[0]
        lons = [glon0 + (outer[i] / GRID_W) * (glon1 - glon0) for i in range(0, len(outer), 2)]
        lats = [glat1 - (outer[i + 1] / GRID_H) * (glat1 - glat0) for i in range(0, len(outer), 2)]
        if max(lons) < lon0 or min(lons) > lon1 or max(lats) < lat0 or min(lats) > lat1:
            continue
        # Scarta isolotti microscopici (< 2 px) per tenere il file leggero
        if (max(lons) - min(lons)) < 0.0008 and (max(lats) - min(lats)) < 0.0006:
            continue

        rings_out: list[list[int]] = []
        for r_idx, ring in enumerate(poly):
            if r_idx > 0 and len(ring) < 28:
                continue
            flat: list[int] = []
            for i in range(0, len(ring), 2):
                lon = glon0 + (ring[i] / GRID_W) * (glon1 - glon0)
                lat = glat1 - (ring[i + 1] / GRID_H) * (glat1 - glat0)
                px, py = proj(lon, lat)
                flat.extend((px, py))
            # Semplificazione più leggera su terraferma enorme, più dettagliata sulle isole
            min_d2 = 9.0 if len(ring) > 1200 else 4.0
            simp = _simplify_ring(flat, min_d2)
            if len(simp) >= 6:
                rings_out.append(simp)
        if rings_out:
            land_polys.append(rings_out)

    nodes_px = {n["id"]: list(proj(n["lon"], n["lat"])) for n in FLOW_NODES}
    return {
        "width": MOV_W,
        "height": MOV_H,
        "land": land_polys,
        "nodes": nodes_px,
    }


def main() -> int:
    try:
        logging.info("Scopro i file .ods del movimento demografico...")
        nat_url = first_ods_link(NATURALE_URL, "saldo")
        mig_url = first_ods_link(TASSO_URL, "saldo")
        imm_url = first_ods_link(IMMIGRAZIONE_URL, "immigrati")
        emi_url = first_ods_link(EMIGRAZIONE_URL, "emigrati")

        logging.info("Scarico saldo naturale 2000-2025: %s", nat_url)
        nat_years, nat_series = parse_balance_series(fetch_bytes(nat_url, retries=2))

        logging.info("Scarico saldo migratorio 2000-2025: %s", mig_url)
        mig_years, mig_series = parse_balance_series(fetch_bytes(mig_url, retries=2))

        common_years = sorted(set(nat_years) & set(mig_years))
        historical_balances: dict[str, list[dict]] = {}
        for z in ("historicCentre", "estuary", "mainland", "municipality"):
            nat_by_y = {r["year"]: r for r in nat_series.get(z, [])}
            mig_by_y = {r["year"]: r for r in mig_series.get(z, [])}
            historical_balances[z] = [
                {
                    "year": y,
                    "births": nat_by_y[y]["in"],
                    "deaths": nat_by_y[y]["out"],
                    "naturalBalance": nat_by_y[y]["balance"],
                    "immigrants": mig_by_y[y]["in"],
                    "emigrants": mig_by_y[y]["out"],
                    "migrationBalance": mig_by_y[y]["balance"],
                    "totalBalance": nat_by_y[y]["balance"] + mig_by_y[y]["balance"],
                }
                for y in common_years
                if y in nat_by_y and y in mig_by_y
            ]

        logging.info("Scarico fasce d'età immigrazione/emigrazione 2025...")
        imm_bytes = fetch_bytes(imm_url, retries=2)
        emi_bytes = fetch_bytes(emi_url, retries=2)
        age_migration = parse_age_migration(imm_bytes, emi_bytes)
        age_year_match = re.search(r"(\d{4})", imm_url)
        age_year = int(age_year_match.group(1)) if age_year_match else common_years[-1]

        logging.info("Scarico matrici cambi quartiere 2007-2025 (Totale, Maschi, Femmine)...")
        year_pages = discover_internal_year_pages(min_year=2007)
        internal_matrices: list[dict] = []
        for yr, page_url in year_pages:
            try:
                sex_urls = discover_internal_sex_ods(page_url)
                rec = parse_internal_year(yr, sex_urls)
                if rec:
                    internal_matrices.append(rec)
                    logging.info(
                        "  Anno %d: %d spostamenti (M=%d, F=%d)",
                        yr,
                        rec["totalInterNodeMoves"],
                        rec["totalMaleMoves"],
                        rec["totalFemaleMoves"],
                    )
            except Exception as exc:  # noqa: BLE001
                logging.warning("  Anno %d saltato (%s)", yr, exc)

        out = {
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "sourceUrl": MOVIMENTO_URL,
            "files": {
                "naturalBalance": nat_url,
                "migrationBalance": mig_url,
                "immigrantsByAge": imm_url,
                "emigrantsByAge": emi_url,
                "internalMovesIndex": INTERNI_URL,
            },
            "balanceYears": common_years,
            "balances": historical_balances,
            "ageMigration": {
                "year": age_year,
                **age_migration,
            },
            "internalFlows": {
                "nodes": FLOW_NODES,
                "years": [m["year"] for m in internal_matrices],
                "byYear": internal_matrices,
            },
        }
    except Exception as exc:  # noqa: BLE001
        logging.error("Pipeline movimento demografico fallita: %s", exc)
        return 1

    os.makedirs(os.path.dirname(OUT_FILE), exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")

    mov_map = build_movement_map()
    if mov_map is not None:
        with open(MAP_OUT_FILE, "w", encoding="utf-8") as f:
            json.dump(mov_map, f, ensure_ascii=False, separators=(",", ":"))
        logging.info("Salvata mappa reale %s (%d poligoni OSM)", MAP_OUT_FILE, len(mov_map["land"]))

    cs_2025 = out["balances"]["historicCentre"][-1]
    logging.info(
        "Salvato %s: %d anni saldi (%d-%d), %d anni matrice interna, Centro Storico %d: nati=%d morti=%d imm=%d emi=%d",
        OUT_FILE,
        len(common_years),
        common_years[0],
        common_years[-1],
        len(internal_matrices),
        cs_2025["year"],
        cs_2025["births"],
        cs_2025["deaths"],
        cs_2025["immigrants"],
        cs_2025["emigrants"],
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
