#!/usr/bin/env python3
"""
VOD - Venice Open Data
Pipeline: serie storica della popolazione residente a Venezia (Centro Storico, Estuario, Terraferma)
dal 1871 e dettaglio annuale per sestiere e località del Centro Storico dal 2001.

Fonte: Comune di Venezia – Servizio Statistica e Ricerca (Anagrafe Comunale),
https://www.comune.venezia.it/it/content/serie-storiche
Output: web/src/data/comune-residenti.json
Uso: python import_comune_residenti.py
"""

from __future__ import annotations

import io
import json
import logging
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
OUT_FILE = os.path.join(BASE_DIR, "..", "web", "src", "data", "comune-residenti.json")

INDEX_URL = "https://www.comune.venezia.it/it/content/serie-storiche"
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

# Località principali del Centro Storico (Quartieri 1 e 2) mostrate singolarmente nel grafico per sestiere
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
    # Gestisce numeri formattati con separatore delle migliaia italiano (es. "47.625") o float ODS ("47625.0")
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
        # Valori non vuoti: [0]=Anno, [1]=CS res, [2]=CS idx, [3]=Estuario res, [4]=Est idx, [5]=Terraferma res, [6]=TF idx, [7]=Tot res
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


def parse_locality_series(ods_bytes: bytes) -> tuple[list[int], list[dict], dict]:
    """Estrae la serie storica per sestiere e località del Centro Storico (Quartieri 1 e 2) dal 2001."""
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

    for row in rows[header_idx + 1 :]:
        if len(row) < 5:
            continue
        mun = row[0].strip()
        quarter_str = row[1].strip()
        name = row[4].strip()
        if not name or name.lower().startswith("totale"):
            continue
        # Solo Centro Storico: Municipalità 1, Quartieri 1 e 2
        if mun != "1" or quarter_str not in ("1", "2"):
            continue
        quarter = int(quarter_str)
        series: list[int] = []
        for col_idx, _ in year_cols:
            raw = row[col_idx] if col_idx < len(row) else ""
            val = to_int(raw)
            series.append(val if val is not None else 0)

        if name in PRIMARY_LOCALITIES:
            latest_val = series[-1]
            prev_val = series[-2] if len(series) >= 2 else latest_val
            first_val = series[0]
            sestieri.append({
                "id": PRIMARY_LOCALITIES[name],
                "name": name,
                "quarter": quarter,
                "latest": latest_val,
                "previous": prev_val,
                "first": first_val,
                "delta1y": latest_val - prev_val,
                "deltaSinceStart": latest_val - first_val,
                "deltaSinceStartPct": round(((latest_val - first_val) / first_val) * 100, 1) if first_val else 0.0,
                "series": series,
            })
        else:
            minor_names.append(name)
            for idx, v in enumerate(series):
                minor_totals[idx] += v

    sestieri.sort(key=lambda s: s["latest"], reverse=True)
    minor = {
        "names": minor_names,
        "latest": minor_totals[-1] if minor_totals else 0,
        "previous": minor_totals[-2] if len(minor_totals) >= 2 else 0,
        "series": minor_totals,
    }
    return years, sestieri, minor


def build(zone_ods: bytes, locality_ods: bytes, zone_url: str, locality_url: str) -> dict:
    history = parse_zone_series(zone_ods)
    locality_years, sestieri, minor = parse_locality_series(locality_ods)

    latest_row = history[-1]
    prev_row = history[-2] if len(history) >= 2 else latest_row
    peak_row = max(history, key=lambda r: r["historicCentre"])

    # Controllo incrociato: somma località Q1+Q2 vs totale Centro Storico nell'ultimo anno
    loc_sum_latest = sum(s["latest"] for s in sestieri) + minor["latest"]
    if locality_years[-1] == latest_row["year"] and loc_sum_latest != latest_row["historicCentre"]:
        logging.warning(
            "Scarto tra somma località (%d) e totale Centro Storico (%d) nel %d",
            loc_sum_latest,
            latest_row["historicCentre"],
            latest_row["year"],
        )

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
        "minorIslands": minor,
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
        out = build(zone_ods, loc_ods, zone_url, loc_url)
    except Exception as e:  # noqa: BLE001
        logging.error("Serie storiche residenti Comune di Venezia non aggiornate: %s", e)
        return 1

    os.makedirs(os.path.dirname(OUT_FILE), exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")

    logging.info(
        "Salvato %s: %d residenti in Centro Storico (%s), %d anni storici, %d sestieri/località",
        OUT_FILE,
        out["latest"]["historicCentre"],
        out["referenceDate"],
        len(out["history"]),
        len(out["sestieri"]),
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
