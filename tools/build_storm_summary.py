"""Build site/data/storm_summary.json from the NOAA Storm Events files.

Reads cache/ncei/ (see fetch_storm_events.py), keeps winter event types only,
and writes the counts the site shows. Every number on the site that comes from
the NOAA record must come from this file, never typed by hand.

What is counted:
- events: rows in the "details" files with a winter event type
- deaths: DEATHS_DIRECT + DEATHS_INDIRECT on those rows
- fatality rows: rows in the "fatalities" files that belong to those events
  (this is where place of death, age and sex come from; a few deaths have
  no fatality row, so the two totals differ slightly)

Usage: python3 tools/build_storm_summary.py
"""
import csv
import gzip
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "ncei"
OUT = ROOT / "site" / "data" / "storm_summary.json"
OUT_STATES = ROOT / "site" / "data" / "states"
OFFICIAL = ROOT / "data" / "official" / "texas_dshs_2021.json"
OUT_GAP = ROOT / "site" / "data" / "gap_texas_2021.json"
OUT_INDEX = ROOT / "site" / "data" / "states.json"
MONTHS = {m: i + 1 for i, m in enumerate(
    "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split())}

WINTER_TYPES = [
    "Winter Storm", "Winter Weather", "Heavy Snow", "Extreme Cold/Wind Chill",
    "Cold/Wind Chill", "Blizzard", "Frost/Freeze", "Ice Storm",
    "Lake-Effect Snow", "Avalanche", "Sleet", "Freezing Fog",
]
NAME = re.compile(
    r"StormEvents_(details|fatalities)-ftp_v1\.0_d(\d{4})_c(\d{8})\.csv\.gz"
)


def newest_per_year(folder):
    """Return {kind: [paths]} with only the newest file for each year."""
    newest = {}
    for path in folder.glob("*.csv.gz"):
        match = NAME.fullmatch(path.name)
        if not match:
            continue
        key = (match.group(1), match.group(2))
        if key not in newest or match.group(3) > newest[key][0]:
            newest[key] = (match.group(3), path)
    files = defaultdict(list)
    for (kind, _year), (_stamp, path) in sorted(newest.items()):
        files[kind].append(path)
    return files


def rows(path):
    with gzip.open(path, "rt", encoding="latin-1", newline="") as handle:
        yield from csv.DictReader(handle)


def to_int(text):
    try:
        return int(text)
    except (TypeError, ValueError):
        return 0


def age_band(text):
    age = to_int(text) if (text or "").strip() else -1
    if age < 0:
        return "Unknown"
    if age < 18:
        return "0-17"
    if age < 40:
        return "18-39"
    if age < 60:
        return "40-59"
    if age < 80:
        return "60-79"
    return "80+"


def iso_date(text):
    """'25-FEB-22 14:30:00' plus the row's own year is safer than the 2-digit year."""
    match = re.match(r"(\d{2})-([A-Z]{3})-\d{2}", text or "")
    if not match or match.group(2) not in MONTHS:
        return None
    return "%02d-%s" % (MONTHS[match.group(2)], match.group(1))


def fatal_events(files):
    """One record per winter event with at least one death, with NOAA's own words.

    'account' is the event narrative. Where NOAA wrote none, the wider episode
    narrative is used and account_scope says "episode", so the site can say so.
    """
    winter = set(WINTER_TYPES)
    events = {}
    for path in files["details"]:
        for row in rows(path):
            if row["EVENT_TYPE"] not in winter:
                continue
            direct, indirect = to_int(row["DEATHS_DIRECT"]), to_int(row["DEATHS_INDIRECT"])
            if direct + indirect == 0:
                continue
            account = " ".join((row.get("EVENT_NARRATIVE") or "").split())
            scope = "event"
            if not account:
                account = " ".join((row.get("EPISODE_NARRATIVE") or "").split())
                scope = "episode" if account else "none"
            month_day = iso_date(row["BEGIN_DATE_TIME"])
            events[row["EVENT_ID"]] = {
                "id": row["EVENT_ID"],
                "date": "%s-%s" % (row["YEAR"], month_day) if month_day else row["YEAR"],
                "state": row["STATE"].title(),
                "area": row["CZ_NAME"].title(),
                "type": row["EVENT_TYPE"],
                "deaths_direct": direct,
                "deaths_indirect": indirect,
                "people": [],
                "account": account,
                "account_scope": scope,
            }
    for path in files["fatalities"]:
        for row in rows(path):
            event = events.get(row["EVENT_ID"])
            if event is None:
                continue
            age = (row["FATALITY_AGE"] or "").strip()
            event["people"].append({
                "place": (row["FATALITY_LOCATION"] or "").strip() or "Unknown",
                "age": to_int(age) if age else None,
                "sex": (row["FATALITY_SEX"] or "").strip() or None,
                "direct": row.get("FATALITY_TYPE") == "D",
            })
    return sorted(events.values(), key=lambda e: (e["date"], e["id"]))


def texas_gap(fatal, official):
    """Hold NOAA's Texas 2021 winter deaths against the state's own count.

    NOAA files deaths by forecast zone ("Inland Harris"), the state by county
    ("Harris"). A zone is matched to a county when the county name appears in
    the zone name as whole words, so county figures are a close match, not exact.
    """
    events = [e for e in fatal if e["state"] == "Texas" and e["date"].startswith("2021")]
    noaa_total = sum(e["deaths_direct"] + e["deaths_indirect"] for e in events)
    counties = []
    matched = 0
    for county, state_count in official["by_county"].items():
        pattern = re.compile(r"\b" + re.escape(county.lower()) + r"\b")
        noaa = sum(e["deaths_direct"] + e["deaths_indirect"]
                   for e in events if pattern.search(e["area"].lower()))
        matched += noaa
        counties.append({"county": county, "state_report": state_count, "noaa": noaa})
    counties.sort(key=lambda row: (-row["state_report"], row["county"]))
    return {
        "state": "Texas",
        "year": 2021,
        "state_report": {"total": official["total"], "by_cause": official["by_cause"],
                         "source": official["source"]},
        "noaa": {"total": noaa_total, "fatal_events": len(events),
                 "matched_to_a_listed_county": matched},
        "difference": official["total"] - noaa_total,
        "counties": counties,
        "note": "The two records were made in different ways. The state checked death "
                "certificates for months after the storm. NOAA's record is compiled by "
                "local forecast offices from reports they receive. County figures are "
                "matched by name from NOAA forecast zones and are approximate.",
    }


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def state_index(summary, fatal):
    """One small row per state for the picker, so a phone loads only what it needs."""
    fatal_count = Counter(event["state"] for event in fatal)
    index = []
    for state, deaths in summary["deaths_by_state"].items():
        index.append({
            "state": state,
            "slug": slug(state),
            "deaths": deaths,
            "fatal_events": fatal_count[state],
            "place_of_death": summary["place_of_death_by_state"].get(state, {}),
            "deaths_by_year": summary["deaths_by_state_year"].get(state, {}),
        })
    return sorted(index, key=lambda row: row["state"])


def summarise(files):
    winter = set(WINTER_TYPES)
    event_state = {}
    events_by_type = Counter()
    events_by_year = Counter()
    deaths_by_type = Counter()
    deaths_by_year = Counter()
    deaths_by_state = Counter()
    deaths_by_state_year = defaultdict(Counter)
    narratives = 0
    deaths_direct = deaths_indirect = 0

    for path in files["details"]:
        for row in rows(path):
            kind = row["EVENT_TYPE"]
            if kind not in winter:
                continue
            year = row["YEAR"]
            state = row["STATE"].title()
            event_state[row["EVENT_ID"]] = state
            events_by_type[kind] += 1
            events_by_year[year] += 1
            if (row.get("EVENT_NARRATIVE") or "").strip():
                narratives += 1
            direct, indirect = to_int(row["DEATHS_DIRECT"]), to_int(row["DEATHS_INDIRECT"])
            deaths_direct += direct
            deaths_indirect += indirect
            total = direct + indirect
            if total:
                deaths_by_type[kind] += total
                deaths_by_year[year] += total
                deaths_by_state[state] += total
                deaths_by_state_year[state][year] += total

    place = Counter()
    ages = Counter()
    sex = Counter()
    place_by_state = defaultdict(Counter)
    fatality_rows = 0
    for path in files["fatalities"]:
        for row in rows(path):
            state = event_state.get(row["EVENT_ID"])
            if state is None:
                continue
            fatality_rows += 1
            where = (row["FATALITY_LOCATION"] or "").strip() or "Unknown"
            place[where] += 1
            place_by_state[state][where] += 1
            ages[age_band(row["FATALITY_AGE"])] += 1
            sex[(row["FATALITY_SEX"] or "").strip() or "Unknown"] += 1

    years = sorted(events_by_year)
    return {
        "source": {
            "name": "NOAA NCEI Storm Events Database",
            "url": "https://www.ncei.noaa.gov/pub/data/swdi/stormevents/csvfiles/",
            "licence": "US Government work, public domain",
            "files": sorted(p.name for kind in files.values() for p in kind),
            "note": "Winter event types only. Deaths are direct plus indirect, "
                    "as recorded by NOAA. This record is known to be incomplete.",
        },
        "winter_types": WINTER_TYPES,
        "years": [years[0], years[-1]] if years else [],
        "totals": {
            "events": sum(events_by_type.values()),
            "events_with_narrative": narratives,
            "deaths": deaths_direct + deaths_indirect,
            "deaths_direct": deaths_direct,
            "deaths_indirect": deaths_indirect,
            "fatality_rows": fatality_rows,
        },
        "events_by_type": dict(events_by_type.most_common()),
        "events_by_year": dict(sorted(events_by_year.items())),
        "deaths_by_type": dict(deaths_by_type.most_common()),
        "deaths_by_year": dict(sorted(deaths_by_year.items())),
        "deaths_by_state": dict(deaths_by_state.most_common()),
        "deaths_by_state_year": {
            state: dict(sorted(by_year.items()))
            for state, by_year in sorted(deaths_by_state_year.items())
        },
        "place_of_death": dict(place.most_common()),
        "place_of_death_by_state": {
            state: dict(counts.most_common())
            for state, counts in sorted(place_by_state.items())
        },
        "age_band": dict(sorted(ages.items())),
        "sex": dict(sex.most_common()),
    }


def main():
    files = newest_per_year(CACHE)
    if not files["details"]:
        raise SystemExit("No files in cache/ncei. Run tools/fetch_storm_events.py first.")
    summary = summarise(files)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT), summary["totals"])
    fatal = fatal_events(files)
    index = state_index(summary, fatal)
    OUT_INDEX.write_text(json.dumps({
        "source": summary["source"], "totals": summary["totals"],
        "years": summary["years"], "place_of_death": summary["place_of_death"],
        "states": index,
    }, separators=(",", ":")) + "\n", encoding="utf-8")
    OUT_STATES.mkdir(parents=True, exist_ok=True)
    for old in OUT_STATES.glob("*.json"):
        old.unlink()
    for row in index:
        events = [e for e in fatal if e["state"] == row["state"]]
        (OUT_STATES / (row["slug"] + ".json")).write_text(json.dumps({
            "state": row["state"], "count": len(events), "events": events,
        }, separators=(",", ":")) + "\n", encoding="utf-8")
    official = json.loads(OFFICIAL.read_text(encoding="utf-8"))
    gap = texas_gap(fatal, official)
    OUT_GAP.write_text(json.dumps(gap, indent=1) + "\n", encoding="utf-8")
    print("wrote", OUT_GAP.relative_to(ROOT), gap["noaa"], "state", gap["state_report"]["total"])
    print("wrote", OUT_INDEX.relative_to(ROOT), "and", len(index), "state files,",
          len(fatal), "fatal events")


if __name__ == "__main__":
    main()
