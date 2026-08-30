"""Download the official localities (yeshuvim) CSV from data.gov.il.

The direct file URL sits behind an AWS WAF browser challenge (returns HTTP 202
with an empty body to non-browser clients), so after trying it once this script
falls back to the CKAN datastore API, which serves the same resource, and
rebuilds the CSV from it.

Usage: python download_yeshuvim.py [output_path]
Default output: yeshuvim_20190501.csv next to this script.
"""

import csv
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

RESOURCE_ID = "ef1c8e7f-9287-4b29-889d-26dbb9c9ad46"
DIRECT_URL = (
    "https://data.gov.il/dataset/3fc54b81-25b3-4ac7-87db-248c3e1602de/"
    f"resource/{RESOURCE_ID}/download/yeshuvim_20190501.csv"
)
API_URL = "https://data.gov.il/api/3/action/datastore_search"
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) datagov-download/1.0"}
PAGE_SIZE = 10_000


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def try_direct() -> bytes | None:
    try:
        data = fetch(DIRECT_URL)
    except Exception as error:  # noqa: BLE001
        print(f"direct download failed: {error}", file=sys.stderr)
        return None
    if not data.strip():
        print("direct download returned empty body (WAF challenge); using datastore API",
              file=sys.stderr)
        return None
    return data


def fetch_via_api() -> tuple[list[str], list[dict]]:
    fields: list[str] = []
    records: list[dict] = []
    offset = 0
    while True:
        query = urllib.parse.urlencode(
            {"resource_id": RESOURCE_ID, "limit": PAGE_SIZE, "offset": offset}
        )
        payload = json.loads(fetch(f"{API_URL}?{query}"))
        if not payload.get("success"):
            raise SystemExit(f"datastore API error: {payload}")
        result = payload["result"]
        if not fields:
            fields = [f["id"] for f in result["fields"] if f["id"] != "_id"]
        page = result["records"]
        records.extend(page)
        offset += len(page)
        if not page or offset >= result["total"]:
            return fields, records


def write_csv(dest: Path, fields: list[str], records: list[dict]) -> None:
    tmp = dest.with_suffix(dest.suffix + ".part")
    # utf-8-sig so Excel opens the Hebrew columns correctly
    with tmp.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)
    tmp.replace(dest)


def main() -> None:
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "yeshuvim_20190501.csv"

    data = try_direct()
    if data is not None:
        tmp = dest.with_suffix(dest.suffix + ".part")
        tmp.write_bytes(data)
        tmp.replace(dest)
        print(f"saved {dest} ({len(data):,} bytes, direct download)")
        return

    fields, records = fetch_via_api()
    if not records:
        raise SystemExit("datastore API returned no records — refusing to write an empty file")
    write_csv(dest, fields, records)
    print(f"saved {dest} ({len(records):,} rows, {len(fields)} columns, via datastore API)")


if __name__ == "__main__":
    main()
