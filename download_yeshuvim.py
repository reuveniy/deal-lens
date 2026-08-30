"""Download the official localities (yeshuvim) list from data.gov.il, enriched
with population.

Two data.gov.il datasets are combined, both keyed by `סמל_ישוב` (the same
settlement code nadlan.gov.il uses as `settlmentID`):

  * localities  (names, district, regional council) — resource 5c78e9fa-…
  * residents by locality & age group (total population + six age bands) —
    resource 64edd0ee-…, continuously updated

The direct file URLs sit behind an AWS WAF browser challenge (empty body / 202 /
rotating filenames), so this script uses the CKAN datastore API, which serves
the same resources, and builds the CSV from it. Each locality row gets the
population columns appended (blank when a locality is absent from the residents
dataset).

Usage: python download_yeshuvim.py [output_path]
Default output: yeshuvim.csv next to this script.
"""

import csv
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

LOCALITIES_RESOURCE = "5c78e9fa-c2e2-4771-93ff-7f400a12f7ba"
POPULATION_RESOURCE = "64edd0ee-3d5d-43ce-8562-c336c24dbc1f"
API_URL = "https://data.gov.il/api/3/action/datastore_search"
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) datagov-download/1.0"}
PAGE_SIZE = 10_000

CODE_FIELD = "סמל_ישוב"
# population columns pulled from the residents dataset and appended to each row
POPULATION_FIELDS = [
    "סהכ", "גיל_0_5", "גיל_6_18", "גיל_19_45", "גיל_46_55", "גיל_56_64", "גיל_65_פלוס",
]


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def normalize_code(value) -> str:
    """Codes arrive with trailing spaces in one dataset and as ints in the other."""
    text = str(value).strip()
    return text.lstrip("0") or "0"  # so "03760" and 3760 collide on the same key


def fetch_records(resource_id: str) -> tuple[list[str], list[dict]]:
    fields: list[str] = []
    records: list[dict] = []
    offset = 0
    while True:
        query = urllib.parse.urlencode(
            {"resource_id": resource_id, "limit": PAGE_SIZE, "offset": offset}
        )
        payload = json.loads(fetch(f"{API_URL}?{query}"))
        if not payload.get("success"):
            raise SystemExit(f"datastore API error for {resource_id}: {payload}")
        result = payload["result"]
        if not fields:
            fields = [f["id"] for f in result["fields"] if f["id"] != "_id"]
        page = result["records"]
        records.extend(page)
        offset += len(page)
        if not page or offset >= result["total"]:
            return fields, records


def population_by_code() -> dict[str, dict]:
    """Return {normalized code: {population column: value}}. Best-effort."""
    try:
        _, records = fetch_records(POPULATION_RESOURCE)
    except Exception as error:  # noqa: BLE001
        print(f"population fetch failed ({error}); writing localities without it",
              file=sys.stderr)
        return {}
    table: dict[str, dict] = {}
    for row in records:
        code = normalize_code(row.get(CODE_FIELD, ""))
        if code and code != "0":
            table[code] = {col: row.get(col) for col in POPULATION_FIELDS}
    return table


def write_csv(dest: Path, fields: list[str], records: list[dict]) -> None:
    tmp = dest.with_suffix(dest.suffix + ".part")
    # utf-8-sig so Excel opens the Hebrew columns correctly
    with tmp.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)
    tmp.replace(dest)


def main() -> None:
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "yeshuvim.csv"

    fields, records = fetch_records(LOCALITIES_RESOURCE)
    if not records:
        raise SystemExit("datastore API returned no localities — refusing to write an empty file")

    population = population_by_code()
    matched = 0
    for row in records:
        pop = population.get(normalize_code(row.get(CODE_FIELD, "")))
        if pop:
            matched += 1
        for col in POPULATION_FIELDS:
            row[col] = pop.get(col) if pop else ""

    fields = fields + [c for c in POPULATION_FIELDS if c not in fields]
    write_csv(dest, fields, records)
    print(f"saved {dest} ({len(records):,} localities, {matched:,} with population, "
          f"{len(fields)} columns, via datastore API)")


if __name__ == "__main__":
    main()
