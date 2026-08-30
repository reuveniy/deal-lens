# /// script
# dependencies = ["pandas", "scikit-learn"]
# ///
"""DealEstimate prototype: an AVM trained on closed deals in madlan_deals_clean.csv.

Point estimate from a gradient-boosted model on log-price, plus a conformal
P10-P90 confidence band calibrated on held-out 5-fold CV residuals.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import KFold

CSV = "/mnt/c/Users/Yoseph/workspace/personal/github/jobs/madlan/madlan_deals_clean.csv"

CONDITION_RANK = {"דורש שיפוץ": 0, "שמור": 1, "במצב טוב": 2, "משופץ": 3, "חדש מקבלן": 4}


def load() -> pd.DataFrame:
    df = pd.read_csv(CSV, encoding="utf-8-sig", parse_dates=["deal_date"])
    # drop junk / extreme-luxury outliers exactly as in the analysis
    q1, q3 = df.price_nis.quantile([0.25, 0.75])
    df = df[(df.price_nis >= 100_000) & (df.price_nis <= q3 + 3 * (q3 - q1))]
    df = df.dropna(subset=["size_sqm", "price_nis"])
    return df.reset_index(drop=True)


def featurize(df: pd.DataFrame) -> pd.DataFrame:
    x = pd.DataFrame(index=df.index)
    x["size_sqm"] = df.size_sqm
    x["rooms"] = df.rooms
    x["floor"] = df.floor
    x["total_floors"] = df.total_floors
    x["floor_ratio"] = df.floor / df.total_floors.replace(0, np.nan)
    x["building_age"] = df.deal_date.dt.year - df.year_built
    x["condition_rank"] = df.condition.map(CONDITION_RANK)
    for col in ["has_elevator", "has_parking", "has_balcony", "has_safe_room"]:
        x[col] = df[col].astype("boolean").astype("Int64").astype(float)
    # market clock: lets the model learn price drift over 2021-2026
    x["deal_month_idx"] = (df.deal_date.dt.year - 2021) * 12 + df.deal_date.dt.month
    # location: median closed ppsqm of city and neighborhood (leave-one-out to avoid
    # leaking each row's own price into its feature)
    for level in ["city", "neighborhood"]:
        grp = df.groupby(level).price_per_sqm_calc
        loo = (grp.transform("sum") - df.price_per_sqm_calc) / (grp.transform("count") - 1)
        x[f"{level}_ppsqm"] = loo.where(grp.transform("count") > 1)
    x["property_type"] = df.property_type.astype("category").cat.codes
    return x


def main() -> None:
    df = load()
    X, y = featurize(df), np.log(df.price_nis)
    print(f"training set: {len(df)} closed deals, {X.shape[1]} features")

    params = dict(max_iter=400, learning_rate=0.06, max_leaf_nodes=15,
                  min_samples_leaf=10, random_state=42)
    point = HistGradientBoostingRegressor(loss="absolute_error", **params)

    # 5-fold CV for honest held-out predictions
    pred = np.zeros(len(df))
    for tr, te in KFold(5, shuffle=True, random_state=42).split(X):
        point.fit(X.iloc[tr], y.iloc[tr]); pred[te] = point.predict(X.iloc[te])

    est, actual = np.exp(pred), df.price_nis.to_numpy()
    ape = np.abs(est - actual) / actual
    # conformal 80% band: calibrate from held-out log-residuals
    resid = y.to_numpy() - pred
    q_lo, q_hi = np.quantile(resid, [0.10, 0.90])
    coverage = ((actual >= np.exp(pred + q_lo)) & (actual <= np.exp(pred + q_hi))).mean()
    print("\n--- held-out accuracy (5-fold CV) ---")
    print(f"median abs error   : ₪{np.median(np.abs(est - actual)):,.0f}")
    print(f"median APE         : {np.median(ape):.1%}")
    print(f"within 10% of price: {(ape <= 0.10).mean():.1%} of deals")
    print(f"within 20% of price: {(ape <= 0.20).mean():.1%} of deals")
    print(f"P10-P90 band covers: {coverage:.1%} of actual prices (target 80%)")

    # feature importance via permutation on a full fit
    point.fit(X, y)
    base = np.median(np.abs(np.exp(point.predict(X)) - actual) / actual)
    imps = {}
    rng = np.random.default_rng(0)
    for col in X.columns:
        Xp = X.copy(); Xp[col] = rng.permutation(Xp[col].to_numpy())
        imps[col] = np.median(np.abs(np.exp(point.predict(Xp)) - actual) / actual) - base
    print("\n--- what drives the estimate (permutation importance, ΔAPE) ---")
    for col, v in sorted(imps.items(), key=lambda kv: -kv[1])[:6]:
        print(f"{col:>18}: +{v:.1%}")

    # demo: value one apartment "today"
    sample = X.iloc[[0]].copy()
    sample["deal_month_idx"] = X.deal_month_idx.max()  # value at latest market clock
    row = df.iloc[0]
    p = np.exp(point.predict(sample))[0]
    l, h = p * np.exp(q_lo), p * np.exp(q_hi)
    print(f"\n--- demo estimate ---")
    print(f"{row.rooms:.0f} rooms, {row.size_sqm:.0f} sqm, {row.condition}, "
          f"{row.neighborhood}, {row.city} (actually sold {row.deal_date.date()} for ₪{row.price_nis:,.0f})")
    print(f"DealEstimate today: ₪{p:,.0f}  (80% band ₪{l:,.0f} – ₪{h:,.0f})")


if __name__ == "__main__":
    main()
