# /// script
# dependencies = ["pandas"]
# ///
"""Convert every nadlan_*_deals.json (or .csv) in this directory to the exact
structure and dtypes of madlan_deals_clean.csv (output: nadlan_*_deals_clean.csv).

JSON inputs are preferred: they carry each asset's prevDeals (עסקאות קודמות —
earlier sales of the same asset, date + amount only), which become their own
deal rows inheriting the asset's physical attributes."""
import glob
import json
import os
import re
import sys

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
YESHUVIM = os.path.join(HERE, "yeshuvim_20190501.csv")

CLEAN_COLUMNS = [
    "deal_id", "city", "neighborhood", "street", "property_type", "rooms",
    "size_sqm", "floor", "total_floors", "year_built", "condition",
    "has_elevator", "has_parking", "has_balcony", "has_safe_room",
    "deal_date", "price_nis", "price_per_sqm", "source", "price_per_sqm_calc",
]

# same normalization vocabulary used for the madlan sample (analyze.py)
CITY_MAP = {
    "תל אביב - יפו": "תל אביב-יפו", "תל אביב": "תל אביב-יפו", "תל אביב יפו": "תל אביב-יפו",
    "באר-שבע": "באר שבע",
    "בית-שמש": "בית שמש",
    "מודיעין מכבים רעות": "מודיעין-מכבים-רעות", "מודיעין": "מודיעין-מכבים-רעות",
}

# nadlan dealNature -> madlan property_type vocabulary; unmapped values pass through
PROPERTY_TYPE_MAP = {
    "דירה בבית קומות": "דירה",
    "מגורים": "דירה",
    "דירת גן": "דירת גן",
    "דירת גג": "דירת גג",
    "קוטג' דו משפחתי": "בית פרטי",
    "קוטג' חד משפחתי": "בית פרטי",
    "קוטג' טורי": "בית פרטי",
    "בית בודד": "בית פרטי",
}

FLOOR_UNITS = {
    "ראשונה": 1, "שניה": 2, "שנייה": 2, "שלישית": 3, "רביעית": 4, "חמישית": 5,
    "שישית": 6, "שביעית": 7, "שמינית": 8, "תשיעית": 9, "עשירית": 10,
    "אחת עשרה": 11, "שתים עשרה": 12, "שתיים עשרה": 12, "שלוש עשרה": 13,
    "ארבע עשרה": 14, "חמש עשרה": 15, "שש עשרה": 16, "שבע עשרה": 17,
    "שמונה עשרה": 18, "תשע עשרה": 19,
}
FLOOR_TENS = {"עשרים": 20, "שלושים": 30, "ארבעים": 40, "חמישים": 50}
FLOOR_TEN_UNITS = {
    "ואחת": 1, "ושתיים": 2, "ושלוש": 3, "וארבע": 4, "וחמש": 5,
    "ושש": 6, "ושבע": 7, "ושמונה": 8, "ותשע": 9,
}


def load_settlements():
    y = pd.read_csv(YESHUVIM, encoding="utf-8-sig", dtype=str)
    y["סמל_ישוב"] = y["סמל_ישוב"].str.strip()
    y["שם_ישוב"] = y["שם_ישוב"].str.strip()
    return dict(zip(y["סמל_ישוב"], y["שם_ישוב"]))


def parse_floor(v):
    """Hebrew floor label -> integer (קרקע=0, מרתף=-1, ordinals, 'קומה N')."""
    if pd.isna(v):
        return pd.NA
    s = re.sub(r"[‎‏]", "", str(v)).strip()
    if not s:
        return pd.NA
    s = s.split(",")[0].strip()  # 'חמישית, שישית' -> first floor of the unit
    if s.startswith("מרתף"):
        m = re.search(r"-?\d+", s)
        return int(m.group()) if m else -1
    if s == "קרקע":
        return 0
    m = re.fullmatch(r"קומה\s*(-?\d+)", s)
    if m:
        return int(m.group(1))
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if s in FLOOR_UNITS:
        return FLOOR_UNITS[s]
    parts = s.split()
    if parts and parts[0] in FLOOR_TENS:
        n = FLOOR_TENS[parts[0]]
        if len(parts) > 1:
            n += FLOOR_TEN_UNITS.get(parts[1], 0)
        return n
    return pd.NA


def parse_street(address):
    """'הנורית 8' -> 'הנורית'; junk like '0' -> NA."""
    if pd.isna(address):
        return pd.NA
    s = str(address).strip()
    if not s or s == "0":
        return pd.NA
    s = re.sub(r"\s+\d+[א-ת']?$", "", s).strip()
    return s or pd.NA


def na_if_zero(series):
    s = pd.to_numeric(series, errors="coerce")
    return s.mask(s == 0)


def load_deals(path):
    """Read a nadlan capture into one row per deal, with prev_index marking
    the asset's earlier sales (0 = the listed deal, 1.. = prevDeals)."""
    if path.endswith(".json"):
        with open(path, encoding="utf-8") as f:
            items = json.load(f)["items"]
        rows = []
        for it in items:
            rows.append({**it, "prev_index": 0})
            for i, prev in enumerate(it.get("prevDeals") or [], 1):
                rows.append({**it, "dealDate": prev.get("dealDate"),
                             "dealAmount": prev.get("dealAmount"),
                             "priceSM": None, "prev_index": i})
        return pd.DataFrame(rows)
    df = pd.read_csv(path, encoding="utf-8-sig")
    df["prev_index"] = (pd.to_numeric(df["prevIndex"], errors="coerce").fillna(0).astype(int)
                        if "prevIndex" in df.columns else 0)
    return df


def convert(path, settlements):
    df = load_deals(path)
    out = pd.DataFrame(index=df.index)

    def src(name):  # optional source field: NA column when absent from a capture
        return df[name] if name in df.columns else pd.Series(pd.NA, index=df.index)

    sid = df["settlmentID"].astype(str).str.strip()
    prev = df["prev_index"].astype(int)
    out["deal_id"] = ("N" + sid + "-" + df["row_id"].astype(int).astype(str).str.zfill(4)
                      + prev.map(lambda i: f"-P{i}" if i else ""))
    city = sid.map(settlements)
    out["city"] = city.map(lambda c: CITY_MAP.get(c, c), na_action="ignore")
    out["neighborhood"] = (src("neighborhoodName").astype(str).str.strip()
                           .replace({"": pd.NA, "nan": pd.NA, "None": pd.NA, "0": pd.NA}))
    out["street"] = src("address").map(parse_street)
    out["property_type"] = (src("dealNature").astype(str).str.strip()
                            .replace({"": pd.NA, "nan": pd.NA, "None": pd.NA})
                            .map(lambda t: PROPERTY_TYPE_MAP.get(t, t), na_action="ignore"))
    out["rooms"] = na_if_zero(src("roomNum")).astype("Float64")
    out["size_sqm"] = na_if_zero(src("assetArea")).round(0).astype("Int64")
    out["floor"] = src("floor").map(parse_floor).astype("Int64")
    out["total_floors"] = na_if_zero(src("buildingFloors")).astype("Int64")
    out["year_built"] = na_if_zero(src("yearBuilt")).astype("Int64")
    # attributes nadlan.gov.il does not publish stay empty (NA)
    out["condition"] = pd.NA
    for col in ["has_elevator", "has_parking", "has_balcony", "has_safe_room"]:
        out[col] = pd.Series(pd.NA, index=df.index, dtype="boolean")
    out["deal_date"] = pd.to_datetime(df["dealDate"], errors="coerce").dt.strftime("%Y-%m-%d")
    out["price_nis"] = na_if_zero(src("dealAmount")).astype("Int64")
    out["price_per_sqm"] = na_if_zero(src("priceSM")).astype("Int64")
    out["source"] = "רשות המסים"  # nadlan.gov.il republishes tax-authority deals
    out["price_per_sqm_calc"] = ((out["price_nis"] / out["size_sqm"])
                                 .round(0).astype("Int64"))
    return out[CLEAN_COLUMNS]


def main():
    settlements = load_settlements()
    # one input per capture, preferring the JSON (it carries prevDeals)
    bases = {}
    for path in glob.glob(os.path.join(HERE, "nadlan_*_deals.json")):
        bases[path[:-5]] = path
    for path in glob.glob(os.path.join(HERE, "nadlan_*_deals.csv")):
        if not path.endswith("_clean.csv"):
            bases.setdefault(path[:-4], path)
    if not bases:
        sys.exit("no nadlan_*_deals.json/.csv files found")
    for base, path in sorted(bases.items()):
        out = convert(path, settlements)
        out_path = base + "_clean.csv"
        out.to_csv(out_path, index=False, encoding="utf-8-sig")
        n_prev = int((out["deal_id"].str.contains("-P")).sum())
        unmapped = sorted(set(out["property_type"].dropna()) - set(PROPERTY_TYPE_MAP.values()))
        print(f"{os.path.basename(path)} -> {os.path.basename(out_path)}: "
              f"{len(out)} rows ({n_prev} prior asset deals), "
              f"city={out['city'].dropna().unique().tolist()}")
        if unmapped:
            print(f"  property_type values kept as-is (no madlan equivalent): {unmapped}")


if __name__ == "__main__":
    main()
