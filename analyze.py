# /// script
# dependencies = ["pandas"]
# ///
import re
import pandas as pd

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 30)
pd.set_option("display.float_format", lambda v: f"{v:,.1f}")

CSV = "/mnt/c/Users/Yoseph/workspace/personal/github/jobs/madlan/madlan_deals_sample.csv"
df = pd.read_csv(CSV, encoding="utf-8-sig")

print("=" * 70)
print("1. RAW DATA OVERVIEW")
print("=" * 70)
print(f"shape: {df.shape[0]} rows x {df.shape[1]} cols")
print(f"duplicate deal_ids: {df.deal_id.duplicated().sum()}")
print(f"fully duplicated rows: {df.duplicated().sum()}")
print("\nmissing values per column:")
miss = df.isna().sum()
print(miss[miss > 0].to_string())

print("\n" + "=" * 70)
print("2. DATA QUALITY ISSUES DETECTED (raw)")
print("=" * 70)
for col in ["has_elevator", "has_parking", "has_balcony", "has_safe_room"]:
    print(f"{col}: {sorted(df[col].dropna().astype(str).str.strip().unique())}")
print("rooms sample values:", sorted(df.rooms.dropna().astype(str).unique())[:14])
print("city raw uniques:", df.city.nunique())
print("date formats sample:", df.deal_date.dropna().sample(8, random_state=1).tolist())
weird_price = df.price_nis.astype(str).str.contains(r"[₪,]", na=False).sum()
print(f"price_nis values containing ₪ or commas: {weird_price}")

# ---------------------------------------------------------------- cleaning
TRUE_SET = {"true", "yes", "1", "כן"}
FALSE_SET = {"false", "no", "0", "לא"}

def to_bool(v):
    if pd.isna(v):
        return pd.NA
    s = str(v).strip().lower()
    return True if s in TRUE_SET else False if s in FALSE_SET else pd.NA

CITY_MAP = {
    "תל אביב": "תל אביב-יפו", "תל אביב יפו": "תל אביב-יפו", "tel aviv-yafo": "תל אביב-יפו", 'ת"א': "תל אביב-יפו",
    "jerusalem": "ירושלים",
    'ב"ש': "באר שבע", "באר-שבע": "באר שבע",
    "בית-שמש": "בית שמש",
    "מודיעין מכבים רעות": "מודיעין-מכבים-רעות", "מודיעין": "מודיעין-מכבים-רעות",
}

def clean_city(v):
    s = str(v).strip()
    return CITY_MAP.get(s.lower(), CITY_MAP.get(s, s))

def clean_price(v):
    if pd.isna(v):
        return pd.NA
    s = re.sub(r"[₪,\s]", "", str(v))
    return float(s) if s else pd.NA

def clean_rooms(v):
    if pd.isna(v):
        return pd.NA
    m = re.search(r"[\d.]+", str(v))
    return float(m.group()) if m else pd.NA

def clean_date(v):
    if pd.isna(v):
        return pd.NaT
    s = str(v).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d.%m.%Y", "%b %Y"):
        try:
            return pd.to_datetime(s, format=fmt)
        except ValueError:
            pass
    return pd.NaT

c = df.copy()
c["city"] = c.city.map(clean_city)
for col in ["neighborhood", "street", "property_type", "condition"]:
    c[col] = c[col].astype(str).str.strip().replace({"nan": pd.NA, "": pd.NA})
for col in ["has_elevator", "has_parking", "has_balcony", "has_safe_room"]:
    c[col] = c[col].map(to_bool)
c["rooms"] = c.rooms.map(clean_rooms)
c["price_nis"] = c.price_nis.map(clean_price).astype("Float64")
c["deal_date"] = c.deal_date.map(clean_date)
c["price_per_sqm_calc"] = c.price_nis / c.size_sqm

# deduplicate: drop exact duplicates, then report conflicting same-id rows and keep first
n0 = len(c)
c = c.drop_duplicates()
conflict_ids = c.loc[c.deal_id.duplicated(), "deal_id"].unique()
print(f"\ndropped {n0 - len(c)} exact duplicate rows")
if len(conflict_ids):
    print(f"deal_ids with CONFLICTING duplicate rows (keeping first): {list(conflict_ids)}")
    print(c[c.deal_id.isin(conflict_ids)].sort_values("deal_id")[
        ["deal_id", "city", "property_type", "size_sqm", "deal_date", "price_nis"]].to_string(index=False))
c = c.drop_duplicates(subset="deal_id", keep="first")

OUT_CSV = CSV.replace("madlan_deals_sample.csv", "madlan_deals_clean.csv")
export = c.copy()
export["deal_date"] = export.deal_date.dt.strftime("%Y-%m-%d")
export["price_per_sqm_calc"] = export.price_per_sqm_calc.round(0).astype("Int64")
export["price_nis"] = export.price_nis.astype("Int64")
for col in ["size_sqm", "floor", "year_built", "price_per_sqm"]:
    export[col] = export[col].astype("Int64")
export.to_csv(OUT_CSV, index=False, encoding="utf-8-sig")
print(f"\nnormalized data written to {OUT_CSV} ({len(export)} rows)")

print("\n" + "=" * 70)
print("3. AFTER CLEANING")
print("=" * 70)
print(f"unparsed dates: {c.deal_date.isna().sum() - df.deal_date.isna().sum()}")
print(f"cities normalized: {df.city.nunique()} raw -> {c.city.nunique()} clean")
print("clean cities:", ", ".join(sorted(c.city.unique())))

# logical consistency checks
future = c.deal_date > pd.Timestamp("2026-08-27")
floor_gt = c.floor > c.total_floors
ppsqm_dev = (c.price_per_sqm - c.price_per_sqm_calc).abs() > 1000
print(f"\nlogical issues: deals dated in the future: {future.sum()}")
print(f"floor > total_floors: {floor_gt.sum()}")
print(f"reported vs recomputed price_per_sqm off by >1000: {ppsqm_dev.sum()}")

q1, q3 = c.price_nis.quantile([0.25, 0.75])
iqr_hi = q3 + 3 * (q3 - q1)
out = c[(c.price_nis < 100_000) | (c.price_nis > iqr_hi)]
print(f"\nprice outliers (<100K or >{iqr_hi/1e6:.1f}M IQR fence): {len(out)}")
print(out[["deal_id", "city", "property_type", "size_sqm", "price_nis", "price_per_sqm"]].to_string(index=False))

# analysis on plausible subset
a = c[(c.price_nis >= 100_000) & (c.price_nis <= iqr_hi)].copy()
print(f"\nanalysis subset: {len(a)} of {len(c)} deals (outliers excluded)")

print("\n" + "=" * 70)
print("4. MARKET ANALYSIS")
print("=" * 70)
print("\n--- By city (sorted by median ₪/sqm) ---")
by_city = (a.groupby("city")
             .agg(deals=("deal_id", "count"),
                  median_price=("price_nis", "median"),
                  median_ppsqm=("price_per_sqm_calc", "median"),
                  median_sqm=("size_sqm", "median"))
             .sort_values("median_ppsqm", ascending=False))
print(by_city.to_string())

print("\n--- By property type ---")
by_type = (a.groupby("property_type")
             .agg(deals=("deal_id", "count"),
                  median_price=("price_nis", "median"),
                  median_ppsqm=("price_per_sqm_calc", "median"))
             .sort_values("median_ppsqm", ascending=False))
print(by_type.to_string())

print("\n--- By condition ---")
by_cond = (a.groupby("condition")
             .agg(deals=("deal_id", "count"), median_ppsqm=("price_per_sqm_calc", "median"))
             .sort_values("median_ppsqm", ascending=False))
print(by_cond.to_string())

print("\n--- By deal year ---")
a["year"] = a.deal_date.dt.year
by_year = (a.dropna(subset=["year"]).groupby(a.year.astype("Int64"))
             .agg(deals=("deal_id", "count"), median_ppsqm=("price_per_sqm_calc", "median")))
print(by_year.to_string())

print("\n--- By source ---")
print(a.groupby("source").agg(deals=("deal_id", "count"),
                              median_price=("price_nis", "median")).to_string())

print("\n--- Feature premiums (median ₪/sqm with vs without) ---")
for col in ["has_elevator", "has_parking", "has_balcony", "has_safe_room"]:
    g = a.groupby(col)["price_per_sqm_calc"].median()
    if True in g.index and False in g.index:
        print(f"{col:>14}: with {g[True]:,.0f}  without {g[False]:,.0f}  premium {g[True]/g[False]-1:+.1%}")

print("\n--- Correlations with price ---")
num = a[["price_nis", "rooms", "size_sqm", "floor", "year_built"]].astype(float)
print(num.corr()["price_nis"].drop("price_nis").to_string())

print("\n--- Overall stats (clean subset) ---")
print(a[["price_nis", "size_sqm", "rooms", "price_per_sqm_calc"]].describe().loc[["mean", "50%", "min", "max"]].to_string())
