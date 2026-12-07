#!/usr/bin/env python3
"""
VOD - Venice Open Data
Pipeline: serie storica della popolazione residente a Venezia (Centro Storico, Estuario, Terraferma)
dal 1871 e dettaglio annuale per sestiere e isola della laguna dal 2001.
Genera inoltre la mappa leggera per la visualizzazione a omini (1 omino = 100 residenti)
del Centro Storico e delle isole dell'Estuario.

Fonte: Comune di Venezia – Servizio Statistica e Ricerca (Anagrafe Comunale),
https://www.comune.venezia.it/it/content/serie-storiche
Output:
  - web/src/data/comune-residenti.json
  - web/public/data/residenti-map.json
Uso: python import_comune_residenti.py
"""

from __future__ import annotations

import io
import json
import logging
import math
import os
import random
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from vod_http import fetch_bytes, fetch_text

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_FILE = os.path.join(BASE_DIR, "..", "web", "src", "data", "comune-residenti.json")
MAP_OUT_FILE = os.path.join(BASE_DIR, "..", "web", "public", "data", "residenti-map.json")
CIVICI_FILE = os.path.join(BASE_DIR, "..", "web", "src", "data", "osm-civici.json")
PUBLIC_DATA_DIR = os.path.join(BASE_DIR, "..", "web", "public", "data")

INDEX_URL = "https://www.comune.venezia.it/it/content/serie-storiche"
MONTHLY_INDEX_URL = "https://www.comune.venezia.it/it/content/mensili"
ITALIAN_MONTHS = {
    "gennaio": 1,
    "febbraio": 2,
    "marzo": 3,
    "aprile": 4,
    "maggio": 5,
    "giugno": 6,
    "luglio": 7,
    "agosto": 8,
    "settembre": 9,
    "ottobre": 10,
    "novembre": 11,
    "dicembre": 12,
}
FALLBACK_ZONE_URL = (
    "https://www.comune.venezia.it/sites/comune.venezia.it/files/page/files/"
    "A01_T01_ST_Pop_zone_1871_2025.ods"
)
FALLBACK_LOCALITY_URL = (
    "https://www.comune.venezia.it/sites/comune.venezia.it/files/page/files/"
    "B02_T05_ST_L_Localit%C3%A0_2001-2025.ods"
)

NS = {
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
}
ATTR_COL_REP = f"{{{NS['table']}}}number-columns-repeated"
ATTR_ROW_REP = f"{{{NS['table']}}}number-rows-repeated"
ATTR_VAL = f"{{{NS['office']}}}value"

GRID_W = 26194
GRID_H = 38701
GRID_FRAME = (12.135, 12.47, 45.205, 45.555)

# Finestra ravvicinata del Centro Storico (6 sestieri, Giudecca, Sacca Fisola, Sant'Elena, San Giorgio)
CENTRE_FRAME = (12.303, 12.3655, 45.4215, 45.4505)
CENTRE_W = 1000
CENTRE_H = 660

# Finestra della laguna con le stesse dimensioni fisse 1000x660 (proporzione Mercatore esatta, nessuno schiacciamento)
LAGOON_W = 1000
LAGOON_H = 660
LAGOON_LAT_MIN = 45.226
LAGOON_LAT_MAX = 45.508
_LAGOON_KM_H = (LAGOON_LAT_MAX - LAGOON_LAT_MIN) * 111.139
_LAGOON_LON_SPAN = (LAGOON_W / (LAGOON_H / _LAGOON_KM_H)) / (111.32 * math.cos(math.radians(45.37)))
LAGOON_LON_MID = 12.358
LAGOON_FRAME = (
    LAGOON_LON_MID - _LAGOON_LON_SPAN / 2,
    LAGOON_LON_MID + _LAGOON_LON_SPAN / 2,
    LAGOON_LAT_MIN,
    LAGOON_LAT_MAX,
)

RESIDENTS_PER_PERSON = 100

# Località principali del Centro Storico (Quartieri 1 e 2)
PRIMARY_LOCALITIES = {
    "Cannaregio": "cannaregio",
    "Castello": "castello",
    "Dorsoduro": "dorsoduro",
    "Santa Croce": "santa-croce",
    "San Polo": "san-polo",
    "Giudecca": "giudecca",
    "San Marco": "san-marco",
    "Sant'Elena": "sant-elena",
    "Sacca Fisola": "sacca-fisola",
}

# Raggruppamento delle località ufficiali dell'Estuario (Quartieri 3, 4, 5 e 6) in isole leggibili sulla mappa
ESTUARY_GROUPS = {
    "lido": ("Lido", 3, {"Lido", "Malamocco", "Alberoni", "Isola San Lazzaro degli Armeni"}),
    "murano": ("Murano", 5, {"Murano"}),
    "pellestrina": ("Pellestrina", 4, {"Pellestrina", "San Pietro in Volta", "Santa Maria del Mare"}),
    "burano": ("Burano", 6, {"Burano"}),
    "sant-erasmo": ("Sant'Erasmo", 5, {"Sant'Erasmo"}),
    "mazzorbo": ("Mazzorbo", 6, {"Mazzorbo", "Mazzorbetto"}),
    "vignole": ("Vignole", 5, {"Vignole"}),
    "torcello": ("Torcello e isole minori", 6, {"Torcello", "Isola San Francesco del Deserto", "Isola Santa Cristina", "Isola La Salina", "Laguna Veneta (M.1 - Q.6)"}),
}

ESTUARY_BBOXES = {
    "murano": (12.340, 12.365, 45.448, 45.465),
    "burano": (12.411, 12.426, 45.480, 45.490),
    "mazzorbo": (12.404, 12.414, 45.483, 45.492),
    "torcello": (12.414, 12.426, 45.494, 45.502),
    "sant-erasmo": (12.385, 12.435, 45.445, 45.475),
    "vignole": (12.370, 12.390, 45.435, 45.448),
    "lido": (12.310, 12.395, 45.335, 45.435),
    "pellestrina": (12.285, 12.346, 45.232, 45.335),
}


def discover_ods_urls(html: str) -> tuple[str, str]:
    """Individua nella pagina indice gli URL .ods più recenti per zone e località."""
    links = re.findall(r'href="([^"]+\.ods)"', html, re.IGNORECASE)
    zone_url = FALLBACK_ZONE_URL
    loc_url = FALLBACK_LOCALITY_URL
    for raw in links:
        full = urllib.parse.urljoin(INDEX_URL, raw)
        low = full.lower()
        if "pop_zone" in low or "a01_t01" in low:
            zone_url = full
        elif "localit" in low or "b02_t05_st_l" in low:
            loc_url = full
    return zone_url, loc_url


def discover_monthly_ods_urls(html: str) -> list[tuple[int, int, str]]:
    """Individua tutti i file .ods mensili nella pagina /it/content/mensili (ordinati cronologicamente)."""
    found: dict[tuple[int, int], str] = {}
    for href, label_html in re.findall(r'href=["\']([^"\']+\.ods)["\'][^>]*>(.*?)</a>', html, re.IGNORECASE | re.DOTALL):
        full = urllib.parse.urljoin(MONTHLY_INDEX_URL, href)
        clean = re.sub(r"<[^>]+>", "", label_html).strip().lower()
        m = re.search(r"([a-zàèéìòù]+)\s+(\d{4})", clean)
        if not m:
            m = re.search(r"([a-z]+)[%20_\s-]+(\d{4})", urllib.parse.unquote(full).lower())
        if not m:
            continue
        month_num = ITALIAN_MONTHS.get(m.group(1))
        year_num = int(m.group(2))
        if month_num and 2020 <= year_num <= 2100:
            found[(year_num, month_num)] = full
    return [(y, mo, found[(y, mo)]) for (y, mo) in sorted(found)]


def parse_monthly_ods(ods_bytes: bytes, year: int, month: int, file_url: str) -> dict | None:
    """Estrae popolazione finale e movimenti demografici del mese (Centro Storico, Estuario, Terraferma, Comune)."""
    rows = parse_ods_rows(ods_bytes, max_cols=30)
    if not rows:
        return None

    end_date = None
    for cell in rows[0]:
        dm = re.search(r"(\d{2})/(\d{2})/(\d{4})", cell)
        if dm:
            end_date = f"{dm.group(3)}-{dm.group(2)}-{dm.group(1)}"
    if not end_date:
        import calendar
        last_day = calendar.monthrange(year, month)[1]
        end_date = f"{year}-{month:02d}-{last_day:02d}"

    cs = est = tf = tot = q1 = q2 = None
    initial_cs = births = deaths = immigrants = emigrants = internal_in = internal_out = None
    for row in rows:
        if len(row) < 25:
            continue
        k = row[0].strip().lower()
        final_mf = to_int(row[24])
        if final_mf is None:
            continue
        if k == "centro storico":
            cs = final_mf
            initial_cs = to_int(row[3])
            births = to_int(row[6]) or 0
            deaths = to_int(row[9]) or 0
            immigrants = to_int(row[12]) or 0
            emigrants = to_int(row[15]) or 0
            internal_in = to_int(row[18]) or 0
            internal_out = to_int(row[21]) or 0
        elif k == "estuario":
            est = final_mf
        elif k == "terraferma":
            tf = final_mf
        elif k == "comune":
            tot = final_mf
        elif k.startswith("s.marco-castello"):
            q1 = final_mf
        elif k.startswith("dorsoduro-s.polo"):
            q2 = final_mf

    if cs is None or est is None or tf is None or tot is None:
        return None

    return {
        "year": year,
        "month": month,
        "ym": f"{year}-{month:02d}",
        "endDate": end_date,
        "fileUrl": file_url,
        "historicCentre": cs,
        "historicCentreInitial": initial_cs if initial_cs is not None else cs,
        "deltaHistoricCentre": cs - initial_cs if initial_cs is not None else 0,
        "estuary": est,
        "mainland": tf,
        "municipality": tot,
        "q1": q1,
        "q2": q2,
        "flows": {
            "births": births or 0,
            "deaths": deaths or 0,
            "naturalBalance": (births or 0) - (deaths or 0),
            "immigrants": immigrants or 0,
            "emigrants": emigrants or 0,
            "externalMigrationBalance": (immigrants or 0) - (emigrants or 0),
            "internalIn": internal_in or 0,
            "internalOut": internal_out or 0,
            "internalBalance": (internal_in or 0) - (internal_out or 0),
        },
    }


def parse_ods_rows(ods_bytes: bytes, max_cols: int = 60) -> list[list[str]]:
    """Estrae le righe del primo foglio di un file ODS mantenendo gli indici di colonna."""
    with zipfile.ZipFile(io.BytesIO(ods_bytes)) as zf:
        root = ET.fromstring(zf.read("content.xml"))
    table = root.find(".//table:table", NS)
    if table is None:
        raise ValueError("Nessun foglio trovato nel file ODS")

    rows: list[list[str]] = []
    for row_el in table.findall("table:table-row", NS):
        row_rep = int(row_el.attrib.get(ATTR_ROW_REP, "1"))
        if row_rep > 50:
            continue
        vals: list[str] = []
        for cell in row_el.findall("table:table-cell", NS):
            col_rep = int(cell.attrib.get(ATTR_COL_REP, "1"))
            txt = "".join(cell.itertext()).strip()
            if not txt:
                val_attr = cell.attrib.get(ATTR_VAL)
                txt = val_attr.strip() if val_attr else ""
            remaining = max_cols - len(vals)
            if remaining <= 0:
                break
            take = min(col_rep, remaining)
            vals.extend([txt] * take)
        while vals and vals[-1] == "":
            vals.pop()
        if vals:
            for _ in range(row_rep):
                rows.append(list(vals))
    return rows


def to_int(value: str | None) -> int | None:
    if value is None:
        return None
    s = value.strip()
    if not s or s in ("-", "–", "..."):
        return None
    if re.fullmatch(r"\d+\.\d{3}(?:\.\d{3})*", s):
        return int(s.replace(".", ""))
    try:
        return int(round(float(s.replace(",", "."))))
    except ValueError:
        digits = re.sub(r"[^\d]", "", s)
        return int(digits) if digits else None


def parse_zone_series(ods_bytes: bytes) -> list[dict]:
    """Estrae la serie storica annuale 1871-presente per Centro Storico, Estuario, Terraferma e Totale Comune."""
    rows = parse_ods_rows(ods_bytes, max_cols=16)
    history: list[dict] = []
    for row in rows:
        ne = [c.strip() for c in row if c.strip()]
        if len(ne) < 8:
            continue
        year_str = ne[0]
        if not re.fullmatch(r"\d{4}", year_str):
            continue
        year = int(year_str)
        cs = to_int(ne[1])
        est = to_int(ne[3])
        tf = to_int(ne[5])
        tot = to_int(ne[7])
        if cs is None or est is None or tf is None or tot is None:
            continue
        history.append({
            "year": year,
            "historicCentre": cs,
            "estuary": est,
            "mainland": tf,
            "municipality": tot,
        })
    history.sort(key=lambda r: r["year"])
    if not history:
        raise ValueError("Serie storica per zone vuota")
    return history


def _make_area_entry(area_id: str, name: str, quarter: int, series: list[int]) -> dict:
    latest_val = series[-1]
    prev_val = series[-2] if len(series) >= 2 else latest_val
    first_val = series[0]
    return {
        "id": area_id,
        "name": name,
        "quarter": quarter,
        "latest": latest_val,
        "previous": prev_val,
        "first": first_val,
        "delta1y": latest_val - prev_val,
        "deltaSinceStart": latest_val - first_val,
        "deltaSinceStartPct": round(((latest_val - first_val) / first_val) * 100, 1) if first_val else 0.0,
        "series": series,
    }


def parse_locality_series(ods_bytes: bytes) -> tuple[list[int], list[dict], dict, list[dict]]:
    """Estrae le serie 2001-presente per sestieri del Centro Storico (Q1-Q2) e isole dell'Estuario (Q3-Q6)."""
    rows = parse_ods_rows(ods_bytes, max_cols=60)
    header_idx = None
    for i, r in enumerate(rows[:10]):
        if any(c.strip().lower() == "località" for c in r):
            header_idx = i
            break
    if header_idx is None:
        raise ValueError("Intestazione 'località' non trovata nel file ODS per località")

    header = rows[header_idx]
    year_cols: list[tuple[int, int]] = []
    for col_idx, label in enumerate(header):
        if re.fullmatch(r"\d{4}", label.strip()):
            year_cols.append((col_idx, int(label.strip())))
    if not year_cols:
        raise ValueError("Nessuna colonna anno trovata nel file località")

    years = [y for _, y in year_cols]
    sestieri: list[dict] = []
    minor_names: list[str] = []
    minor_totals = [0] * len(years)
    estuary_acc: dict[str, list[int]] = {gid: [0] * len(years) for gid in ESTUARY_GROUPS}

    for row in rows[header_idx + 1 :]:
        if len(row) < 5:
            continue
        mun = row[0].strip()
        quarter_str = row[1].strip()
        name = row[4].strip()
        if not name or name.lower().startswith("totale"):
            continue
        if quarter_str not in ("1", "2", "3", "4", "5", "6"):
            continue
        quarter = int(quarter_str)
        series: list[int] = []
        for col_idx, _ in year_cols:
            raw = row[col_idx] if col_idx < len(row) else ""
            val = to_int(raw)
            series.append(val if val is not None else 0)

        if mun == "1" and quarter in (1, 2):
            if name in PRIMARY_LOCALITIES:
                sestieri.append(_make_area_entry(PRIMARY_LOCALITIES[name], name, quarter, series))
            else:
                minor_names.append(name)
                for idx, v in enumerate(series):
                    minor_totals[idx] += v
        elif quarter in (3, 4, 5, 6):
            matched = False
            for gid, (_, _, names_set) in ESTUARY_GROUPS.items():
                if name in names_set:
                    for idx, v in enumerate(series):
                        estuary_acc[gid][idx] += v
                    matched = True
                    break
            if not matched:
                for idx, v in enumerate(series):
                    estuary_acc["torcello"][idx] += v

    sestieri.sort(key=lambda s: s["latest"], reverse=True)
    minor = {
        "names": minor_names,
        "latest": minor_totals[-1] if minor_totals else 0,
        "previous": minor_totals[-2] if len(minor_totals) >= 2 else 0,
        "series": minor_totals,
    }
    estuary_islands = [
        _make_area_entry(gid, label, q, estuary_acc[gid])
        for gid, (label, q, _) in ESTUARY_GROUPS.items()
        if any(estuary_acc[gid])
    ]
    estuary_islands.sort(key=lambda s: s["latest"], reverse=True)
    return years, sestieri, minor, estuary_islands


def build(
    zone_ods: bytes,
    locality_ods: bytes,
    zone_url: str,
    locality_url: str,
    monthly: list[dict] | None = None,
) -> dict:
    history = parse_zone_series(zone_ods)
    locality_years, sestieri, minor, estuary_islands = parse_locality_series(locality_ods)

    latest_row = history[-1]
    prev_row = history[-2] if len(history) >= 2 else latest_row
    peak_row = max(history, key=lambda r: r["historicCentre"])

    loc_sum_latest = sum(s["latest"] for s in sestieri) + minor["latest"]
    if locality_years[-1] == latest_row["year"] and loc_sum_latest != latest_row["historicCentre"]:
        logging.warning("Scarto località Centro Storico (%d) vs totale (%d)", loc_sum_latest, latest_row["historicCentre"])

    est_sum_latest = sum(s["latest"] for s in estuary_islands)
    if locality_years[-1] == latest_row["year"] and est_sum_latest != latest_row["estuary"]:
        logging.warning("Scarto località Estuario (%d) vs totale (%d)", est_sum_latest, latest_row["estuary"])

    delta_1y = latest_row["historicCentre"] - prev_row["historicCentre"]
    delta_1y_pct = round((delta_1y / prev_row["historicCentre"]) * 100, 2) if prev_row["historicCentre"] else 0.0
    delta_peak = latest_row["historicCentre"] - peak_row["historicCentre"]
    delta_peak_pct = round((delta_peak / peak_row["historicCentre"]) * 100, 1) if peak_row["historicCentre"] else 0.0

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "Comune di Venezia – Servizio Statistica e Ricerca (Anagrafe Comunale)",
        "sourceUrl": INDEX_URL,
        "files": {"zones": zone_url, "localities": locality_url},
        "referenceYear": latest_row["year"],
        "referenceDate": f"{latest_row['year']}-12-31",
        "latest": {
            **latest_row,
            "deltaHistoricCentre": delta_1y,
            "deltaHistoricCentrePct": delta_1y_pct,
            "historicCentreSharePct": round((latest_row["historicCentre"] / latest_row["municipality"]) * 100, 1),
        },
        "peak": {
            "year": peak_row["year"],
            "historicCentre": peak_row["historicCentre"],
            "deltaFromPeak": delta_peak,
            "deltaFromPeakPct": delta_peak_pct,
        },
        "history": history,
        "localityYears": locality_years,
        "sestieri": sestieri,
        "estuaryIslands": estuary_islands,
        "minorIslands": minor,
        "monthlySourceUrl": MONTHLY_INDEX_URL,
        "monthly": monthly or [],
    }


def _find_hashed_file(prefix: str) -> str | None:
    if not os.path.isdir(PUBLIC_DATA_DIR):
        return None
    matches = sorted(f for f in os.listdir(PUBLIC_DATA_DIR) if f.startswith(prefix) and f.endswith(".json"))
    return os.path.join(PUBLIC_DATA_DIR, matches[-1]) if matches else None


def _gx_to_lon(x: float) -> float:
    lon0, lon1, _, _ = GRID_FRAME
    return lon0 + (x / GRID_W) * (lon1 - lon0)


def _gy_to_lat(y: float) -> float:
    _, _, lat0, lat1 = GRID_FRAME
    return lat1 - (y / GRID_H) * (lat1 - lat0)


def _project(lon: float, lat: float, frame: tuple[float, float, float, float], w: int, h: int) -> tuple[float, float]:
    lon0, lon1, lat0, lat1 = frame
    return ((lon - lon0) / (lon1 - lon0)) * w, ((lat1 - lat) / (lat1 - lat0)) * h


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


def _point_in_ring(x: float, y: float, ring_lonlat: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(ring_lonlat)
    j = n - 1
    for i in range(n):
        xi, yi = ring_lonlat[i]
        xj, yj = ring_lonlat[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _sample_pool(
    anchors: list[tuple[float, float]],
    count: int,
    frame: tuple[float, float, float, float],
    w: int,
    h: int,
    jitter: float,
    rng: random.Random,
) -> tuple[list[int], list[int]]:
    avg_mx = int(round(sum(_project(p[0], p[1], frame, w, h)[0] for p in anchors) / len(anchors)))
    avg_my = int(round(sum(_project(p[0], p[1], frame, w, h)[1] for p in anchors) / len(anchors)))
    pool = list(anchors)
    rng.shuffle(pool)
    pts: list[tuple[int, int]] = []
    for i in range(count):
        lon, lat = pool[i % len(pool)]
        mx, my = _project(lon, lat, frame, w, h)
        mx_i = max(8, min(w - 8, int(round(mx + rng.uniform(-jitter, jitter)))))
        my_i = max(8, min(h - 8, int(round(my + rng.uniform(-jitter, jitter)))))
        pts.append((mx_i, my_i))
    rng.shuffle(pts)
    flat: list[int] = []
    for x, y in pts:
        flat.extend((x, y))
    return [avg_mx, avg_my], flat


def build_residents_map(dataset: dict) -> dict | None:
    """Costruisce la mappa del Centro Storico (zoom) e della Laguna completa con le isole (1 omino = 100 residenti)."""
    land_path = _find_hashed_file("land-hi-")
    bld_path = _find_hashed_file("buildings-")
    if not land_path or not bld_path or not os.path.exists(CIVICI_FILE):
        logging.warning("File geometrici locali non trovati: mappa non rigenerata")
        return None

    with open(land_path, encoding="utf-8") as f:
        land_hi = json.load(f)

    # 1. Estrae le isole per entrambe le viste (Centro Storico e Laguna completa, escludendo la terraferma)
    c_lon0, c_lon1, c_lat0, c_lat1 = CENTRE_FRAME
    l_lon0, l_lon1, l_lat0, l_lat1 = LAGOON_FRAME

    centre_islands: list[list[list[int]]] = []
    lagoon_islands: list[list[list[int]]] = []
    pellestrina_ring: list[tuple[float, float]] = []

    for poly in land_hi:
        outer = poly[0]
        lons = [_gx_to_lon(outer[i]) for i in range(0, len(outer), 2)]
        lats = [_gy_to_lat(outer[i + 1]) for i in range(0, len(outer), 2)]
        min_lon, max_lon = min(lons), max(lons)
        min_lat, max_lat = min(lats), max(lats)

        # Identifica il poligono principale di Pellestrina per campionare punti abitati
        if len(lons) > 200 and 12.28 <= min_lon and max_lon <= 12.35 and 45.23 <= min_lat and max_lat <= 45.34:
            pellestrina_ring = list(zip(lons, lats))

        # Vista Centro Storico
        if (
            max_lon >= c_lon0 and min_lon <= c_lon1 and max_lat >= c_lat0 and min_lat <= c_lat1
            and min_lon >= c_lon0 - 0.008 and max_lon <= c_lon1 + 0.008
            and min_lat >= c_lat0 - 0.006 and max_lat <= c_lat1 + 0.006
        ):
            rings_c: list[list[int]] = []
            for ring in poly:
                flat: list[int] = []
                for i in range(0, len(ring), 2):
                    mx, my = _project(_gx_to_lon(ring[i]), _gy_to_lat(ring[i + 1]), CENTRE_FRAME, CENTRE_W, CENTRE_H)
                    flat.extend((int(round(mx)), int(round(my))))
                simp = _simplify_ring(flat, min_dist_sq=3.0)
                if len(simp) >= 6:
                    rings_c.append(simp)
            if rings_c:
                centre_islands.append(rings_c)

        # Vista Laguna e Isole: esclude terraferma (ovest < 12.275 o nord > 45.51 o est Cavallino > 12.445)
        if (
            min_lon >= 12.275 and max_lon <= 12.445 and min_lat >= 45.228 and max_lat <= 45.506
            and (max_lon - min_lon) < 0.14
        ):
            rings_l: list[list[int]] = []
            for ring in poly:
                flat_l: list[int] = []
                for i in range(0, len(ring), 2):
                    mx, my = _project(_gx_to_lon(ring[i]), _gy_to_lat(ring[i + 1]), LAGOON_FRAME, LAGOON_W, LAGOON_H)
                    flat_l.extend((int(round(mx)), int(round(my))))
                simp_l = _simplify_ring(flat_l, min_dist_sq=4.0)
                if len(simp_l) >= 6:
                    rings_l.append(simp_l)
            if rings_l:
                lagoon_islands.append(rings_l)

    # 2. Ancoraggi abitati reali per i 9 sestieri/zone del Centro Storico
    with open(CIVICI_FILE, encoding="utf-8") as f:
        civici_by_sestiere = json.load(f)["civici"]

    sestieri_data = dataset["sestieri"]
    estuary_data = dataset["estuaryIslands"]
    anchors_centre: dict[str, list[tuple[float, float]]] = {s["id"]: [] for s in sestieri_data}
    anchors_estuary: dict[str, list[tuple[float, float]]] = {e["id"]: [] for e in estuary_data}

    ref_pts: list[tuple[float, float, str]] = []
    for sname, items in civici_by_sestiere.items():
        for it in items:
            lon, lat = float(it[2]), float(it[3])
            if not (c_lon0 <= lon <= c_lon1 and c_lat0 <= lat <= c_lat1):
                continue
            if lat < 45.4289:
                zid = "sacca-fisola" if lon < 12.3178 else ("giudecca" if lon < 12.3408 else "")
            elif sname == "Castello" and lon > 12.3562 and lat < 45.4355:
                zid = "sant-elena"
            else:
                zid = sname.lower().replace(" ", "-")
            if zid in anchors_centre:
                ref_pts.append((lon, lat, zid))
                anchors_centre[zid].append((lon, lat))

    cell = 0.0015
    grid_civ: dict[tuple[int, int], list[tuple[float, float, str]]] = {}
    for lon, lat, zid in ref_pts:
        if zid in ("giudecca", "sacca-fisola", "sant-elena"):
            continue
        grid_civ.setdefault((int(lon / cell), int(lat / cell)), []).append((lon, lat, zid))

    def classify_centre(lon: float, lat: float) -> str | None:
        if lat < 45.4289:
            return "sacca-fisola" if lon < 12.3178 else ("giudecca" if lon < 12.3408 else None)
        if lon > 12.3562 and lat < 45.4355:
            return "sant-elena"
        if lon < 12.3095:
            return None
        cx, cy = int(lon / cell), int(lat / cell)
        best_d = 1e9
        best_z = None
        for dx in (-2, -1, 0, 1, 2):
            for dy in (-2, -1, 0, 1, 2):
                for clon, clat, cz in grid_civ.get((cx + dx, cy + dy), ()):
                    d = (lon - clon) ** 2 + (lat - clat) ** 2
                    if d < best_d:
                        best_d = d
                        best_z = cz
        return best_z if best_d <= 0.0025 ** 2 else None

    with open(bld_path, encoding="utf-8") as f:
        bld_data = json.load(f)
    gs = bld_data["gridScale"]
    for b in bld_data["buildings"]:
        if b.get("c") not in ("residential", "palazzo", "commercial", None, ""):
            continue
        ring = b["r"][0]
        xs, ys = [ring[0]], [ring[1]]
        for i in range(2, len(ring), 2):
            xs.append(xs[-1] + ring[i])
            ys.append(ys[-1] + ring[i + 1])
        lon = _gx_to_lon((sum(xs) / len(xs)) / gs)
        lat = _gy_to_lat((sum(ys) / len(ys)) / gs)
        if c_lon0 <= lon <= c_lon1 and c_lat0 <= lat <= c_lat1:
            zid = classify_centre(lon, lat)
            if zid and zid in anchors_centre:
                anchors_centre[zid].append((lon, lat))
                if b.get("c") == "residential":
                    anchors_centre[zid].append((lon, lat))
            continue
        for eid, (x0, x1, y0, y1) in ESTUARY_BBOXES.items():
            if x0 <= lon <= x1 and y0 <= lat <= y1 and eid in anchors_estuary:
                anchors_estuary[eid].append((lon, lat))
                break

    # Campiona punti interni sul poligono reale di Pellestrina (non coperto dal ritaglio buildings)
    rng = random.Random(421)
    if pellestrina_ring and len(anchors_estuary.get("pellestrina", [])) < 60:
        pxs = [p[0] for p in pellestrina_ring]
        pys = [p[1] for p in pellestrina_ring]
        px0, px1, py0, py1 = min(pxs), max(pxs), min(pys), max(pys)
        tries = 0
        while len(anchors_estuary["pellestrina"]) < 140 and tries < 25000:
            tries += 1
            rx = rng.uniform(px0, px1)
            ry = rng.uniform(py0, py1)
            if _point_in_ring(rx, ry, pellestrina_ring):
                anchors_estuary["pellestrina"].append((rx, ry))

    # 3. Dimensionamento pool per coprire l'intera serie 1871-2026 (compreso il picco 1951 del Centro Storico e 1981 dell'Estuario)
    peak_cs = max(h["historicCentre"] for h in dataset["history"])
    base_2001_cs = sum(s["series"][0] for s in sestieri_data)
    cs_peak_scale = (peak_cs / base_2001_cs) if base_2001_cs else 1.0

    peak_est = max(h["estuary"] for h in dataset["history"])
    base_2001_est = sum(e["series"][0] for e in estuary_data)
    est_peak_scale = (peak_est / base_2001_est) if base_2001_est else 1.0

    centre_zones_out: dict[str, dict] = {}
    all_centre_anchors: list[tuple[float, float]] = []
    for s in sestieri_data:
        zid = s["id"]
        anchors = anchors_centre.get(zid) or []
        if not anchors:
            continue
        all_centre_anchors.extend(anchors)
        max_needed = max(max(s["series"]), int(math.ceil(s["series"][0] * cs_peak_scale)))
        count = max(1, int(math.ceil(max_needed / RESIDENTS_PER_PERSON)) + 2)
        label, flat = _sample_pool(anchors, count, CENTRE_FRAME, CENTRE_W, CENTRE_H, jitter=4.0, rng=rng)
        centre_zones_out[zid] = {"label": label, "dots": flat}

    lagoon_zones_out: dict[str, dict] = {}
    # Nella vista Laguna includiamo sia il Centro Storico (come blocco unico) sia le 8 isole dell'Estuario
    if all_centre_anchors:
        cs_lagoon_count = int(math.ceil(peak_cs / RESIDENTS_PER_PERSON)) + 2
        label, flat = _sample_pool(all_centre_anchors, cs_lagoon_count, LAGOON_FRAME, LAGOON_W, LAGOON_H, jitter=2.2, rng=rng)
        lagoon_zones_out["centro-storico"] = {"label": label, "dots": flat}

    for e in estuary_data:
        eid = e["id"]
        anchors = anchors_estuary.get(eid) or []
        if not anchors:
            continue
        max_needed = max(max(e["series"]), int(math.ceil(e["series"][0] * est_peak_scale)))
        count = max(2, int(math.ceil(max_needed / RESIDENTS_PER_PERSON)) + 2)
        label, flat = _sample_pool(anchors, count, LAGOON_FRAME, LAGOON_W, LAGOON_H, jitter=2.5, rng=rng)
        lagoon_zones_out[eid] = {"label": label, "dots": flat}

    # Coordinate punto di ingresso/uscita verso la terraferma (Ponte della Libertà)
    c_exit_x, c_exit_y = _project(12.307, 45.442, CENTRE_FRAME, CENTRE_W, CENTRE_H)
    l_exit_x, l_exit_y = _project(12.260, 45.468, LAGOON_FRAME, LAGOON_W, LAGOON_H)

    return {
        "residentsPerPerson": RESIDENTS_PER_PERSON,
        "centre": {
            "width": CENTRE_W,
            "height": CENTRE_H,
            "exit": [int(round(c_exit_x)), int(round(c_exit_y))],
            "islands": centre_islands,
            "zones": centre_zones_out,
        },
        "lagoon": {
            "width": LAGOON_W,
            "height": LAGOON_H,
            "exit": [int(round(l_exit_x)), int(round(l_exit_y))],
            "islands": lagoon_islands,
            "zones": lagoon_zones_out,
        },
    }


def main() -> int:
    try:
        try:
            html = fetch_text(INDEX_URL, retries=2)
            zone_url, loc_url = discover_ods_urls(html)
        except Exception as e:  # noqa: BLE001
            logging.warning("Indice Comune non letto (%s), uso gli URL noti", e)
            zone_url, loc_url = FALLBACK_ZONE_URL, FALLBACK_LOCALITY_URL

        logging.info("Scarico serie per zone: %s", zone_url)
        zone_ods = fetch_bytes(zone_url, retries=2)
        logging.info("Scarico serie per località: %s", loc_url)
        loc_ods = fetch_bytes(loc_url, retries=2)

        monthly_records: list[dict] = []
        try:
            monthly_html = fetch_text(MONTHLY_INDEX_URL, retries=2)
            monthly_urls = discover_monthly_ods_urls(monthly_html)
            logging.info("Trovati %d bilanci mensili su %s", len(monthly_urls), MONTHLY_INDEX_URL)
            for yr, mo, m_url in monthly_urls:
                try:
                    m_bytes = fetch_bytes(m_url, retries=2)
                    rec = parse_monthly_ods(m_bytes, yr, mo, m_url)
                    if rec:
                        monthly_records.append(rec)
                except Exception as me:  # noqa: BLE001
                    logging.warning("Bilancio mensile %04d-%02d saltato (%s)", yr, mo, me)
        except Exception as me:  # noqa: BLE001
            logging.warning("Indice bilanci mensili non letto (%s)", me)

        out = build(zone_ods, loc_ods, zone_url, loc_url, monthly=monthly_records)
    except Exception as e:  # noqa: BLE001
        logging.error("Serie storiche residenti Comune di Venezia non aggiornate: %s", e)
        return 1

    os.makedirs(os.path.dirname(OUT_FILE), exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")

    map_payload = build_residents_map(out)
    if map_payload is not None:
        os.makedirs(os.path.dirname(MAP_OUT_FILE), exist_ok=True)
        with open(MAP_OUT_FILE, "w", encoding="utf-8") as f:
            json.dump(map_payload, f, ensure_ascii=False, separators=(",", ":"))
        logging.info(
            "Salvata mappa %s: Centro Storico (%d isole, %d omini max) + Laguna (%d isole, %d omini max)",
            MAP_OUT_FILE,
            len(map_payload["centre"]["islands"]),
            sum(len(z["dots"]) // 2 for z in map_payload["centre"]["zones"].values()),
            len(map_payload["lagoon"]["islands"]),
            sum(len(z["dots"]) // 2 for z in map_payload["lagoon"]["zones"].values()),
        )

    logging.info(
        "Salvato %s: %d Centro Storico, %d Estuario (%s), %d anni storici",
        OUT_FILE,
        out["latest"]["historicCentre"],
        out["latest"]["estuary"],
        out["referenceDate"],
        len(out["history"]),
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
