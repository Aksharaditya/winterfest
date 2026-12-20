"""Download the NOAA NCEI Storm Events Database bulk files (US, public domain).

Source: https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/
For each year it keeps only the newest "details" and "fatalities" file
(NOAA re-issues each year with a new creation stamp, the cYYYYMMDD part).

Files go to cache/ncei/ which is git-ignored. Safe to re-run: files already
on disk are skipped.

Usage: python3 tools/fetch_storm_events.py [first_year] [last_year]
"""
import re
import sys
import urllib.request
from pathlib import Path

BASE = "https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/"
CACHE = Path(__file__).resolve().parent.parent / "cache" / "ncei"
NAME = re.compile(
    r"StormEvents_(details|fatalities)-ftp_v1\.0_d(\d{4})_c(\d{8})\.csv\.gz"
)
UA = {"User-Agent": "winterfest-student-project"}


def latest_files(listing_html, first_year, last_year):
    """Pick the newest file for each (kind, year) from the directory listing."""
    newest = {}
    for match in NAME.finditer(listing_html):
        kind, year, stamp = match.group(1), int(match.group(2)), match.group(3)
        if not first_year <= year <= last_year:
            continue
        key = (kind, year)
        if key not in newest or stamp > newest[key][0]:
            newest[key] = (stamp, match.group(0))
    return sorted(name for _, name in newest.values())


def main():
    first_year = int(sys.argv[1]) if len(sys.argv) > 1 else 1996
    last_year = int(sys.argv[2]) if len(sys.argv) > 2 else 2026
    CACHE.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(BASE, headers=UA)
    listing = urllib.request.urlopen(request, timeout=60).read().decode("utf-8", "replace")
    names = latest_files(listing, first_year, last_year)
    for name in names:
        target = CACHE / name
        if target.exists() and target.stat().st_size > 0:
            continue
        print("fetching", name, flush=True)
        part = target.with_suffix(".part")
        request = urllib.request.Request(BASE + name, headers=UA)
        with urllib.request.urlopen(request, timeout=300) as response:
            part.write_bytes(response.read())
        part.rename(target)
    print(len(names), "files expected,", len(list(CACHE.glob("*.csv.gz"))), "on disk")


if __name__ == "__main__":
    main()
