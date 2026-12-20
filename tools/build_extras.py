"""Build the smaller data files from files already built or fetched.

Light on purpose: it reads site/data/states/*.json (made by
build_storm_summary.py) and data/official/*.json, not the raw NOAA files.

Writes:
- site/data/gap_cook_county.json  one county's medical examiner count held
                                  against NOAA's record for all of Illinois
- site/data/words.json            how many of NOAA's fatal-event accounts
                                  mention each of a list of words

Usage: python3 tools/build_extras.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATES = ROOT / "site" / "data" / "states"
COOK = ROOT / "data" / "official" / "cook_county_cold.json"
OUT_COOK = ROOT / "site" / "data" / "gap_cook_county.json"
OUT_WORDS = ROOT / "site" / "data" / "words.json"

# Words to count in NOAA's accounts. Each entry: label, and the patterns that count.
WORDS = [
    ("hypothermia", [r"hypotherm"]),
    ("exposure", [r"\bexposure\b"]),
    ("found outside or in the snow", [r"found (dead|deceased|frozen|unresponsive)?\s*(outside|outdoors|in the snow|in a snow)"]),
    ("homeless", [r"\bhomeless"]),
    ("carbon monoxide", [r"carbon monoxide"]),
    ("generator", [r"\bgenerator"]),
    ("shoveling snow", [r"shovel"]),
    ("heart attack", [r"heart attack", r"cardiac"]),
    ("stranded or stuck", [r"\bstranded\b", r"\bstuck\b"]),
    ("lost control of a vehicle", [r"lost control"]),
    ("avalanche", [r"avalanche"]),
    ("fell through ice", [r"(fell|fallen|falling|broke) through (the )?(thin )?ice"]),
    ("power outage", [r"power outage", r"without power", r"lost power", r"no power"]),
    ("alcohol", [r"\balcohol", r"intoxicat"]),
    ("elderly", [r"\belderly\b"]),
]


def load_events():
    events = []
    for path in sorted(STATES.glob("*.json")):
        events.extend(json.loads(path.read_text(encoding="utf-8"))["events"])
    return events


def word_counts(events):
    """Count accounts that mention each word. One event counts once per word."""
    written = [e for e in events if e["account_scope"] == "event"]
    rows = []
    for label, patterns in WORDS:
        regex = re.compile("|".join(patterns), re.IGNORECASE)
        matching = [e for e in written if regex.search(e["account"])]
        rows.append({
            "word": label,
            "accounts": len(matching),
            "deaths_in_those_events": sum(e["deaths_direct"] + e["deaths_indirect"] for e in matching),
        })
    rows.sort(key=lambda row: -row["accounts"])
    return {
        "note": "Counts of NOAA's own event accounts that mention each word, among fatal "
                "winter events that have an account of the event itself. A mention is not "
                "a cause of death, and an account can mention several words.",
        "accounts_searched": len(written),
        "words": rows,
    }


def complete_years(cook, noaa_last_complete_year):
    """Years that are whole calendar years in both records.

    The Medical Examiner's cold flag starts part-way through its first year, and
    both records are still open for the current year, so those are left out.
    """
    years = sorted(cook["by_year"])
    if cook.get("first_cold_related_death", "")[5:] > "01-01":
        years = years[1:]
    return [year for year in years if int(year) <= noaa_last_complete_year]


def cook_gap(illinois_events, cook, noaa_last_complete_year=2025):
    """Cook County's medical examiner count against NOAA for all of Illinois, by year."""
    years = complete_years(cook, noaa_last_complete_year)
    noaa_state = {year: 0 for year in years}
    noaa_cook = {year: 0 for year in years}
    for event in illinois_events:
        year = event["date"][:4]
        if year not in noaa_state:
            continue
        deaths = event["deaths_direct"] + event["deaths_indirect"]
        noaa_state[year] += deaths
        if re.search(r"\bcook\b", event["area"].lower()):
            noaa_cook[year] += deaths
    rows = [{"year": year, "medical_examiner_cook_county": cook["by_year"][year],
             "noaa_illinois": noaa_state[year], "noaa_cook_county": noaa_cook[year]}
            for year in years]
    return {
        "years": [years[0], years[-1]],
        "medical_examiner": {
            "total": sum(cook["by_year"][year] for year in years),
            "total_all_dates": cook["cold_related_total"],
            "first_flagged_death": cook.get("first_cold_related_death"),
            "by_month": cook["by_month"],
            "by_sex": cook["by_sex"],
            "by_age_band": cook["by_age_band"],
            "source": cook["source"],
        },
        "noaa": {"illinois_total": sum(noaa_state.values()),
                 "cook_county_total": sum(noaa_cook.values())},
        "by_year": rows,
        "note": "These records count different things. The Medical Examiner flags any death "
                "in Cook County where cold was a factor, on any day. NOAA's record lists "
                "deaths that forecast offices tied to a recorded storm or cold event. The "
                "comparison shows how many cold deaths happen outside that record, not an "
                "error in either one. Only whole calendar years in both records are compared. "
                "NOAA's Cook County figure is matched by zone name.",
    }


def main():
    events = load_events()
    OUT_WORDS.write_text(json.dumps(word_counts(events), indent=1) + "\n", encoding="utf-8")
    print("wrote", OUT_WORDS.name)
    if COOK.exists():
        cook = json.loads(COOK.read_text(encoding="utf-8"))
        illinois = json.loads((STATES / "illinois.json").read_text(encoding="utf-8"))["events"]
        gap = cook_gap(illinois, cook)
        OUT_COOK.write_text(json.dumps(gap, indent=1) + "\n", encoding="utf-8")
        print("wrote", OUT_COOK.name, gap["medical_examiner"]["total"], "vs", gap["noaa"])
    else:
        print("skipped Cook County: run tools/fetch_cook_county.py first")


if __name__ == "__main__":
    main()
