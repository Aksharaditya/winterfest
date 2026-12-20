"""Build site/data/people.json: one compact row per person in NOAA's fatality records.

Reads ONLY site/data/states/*.json (made by build_storm_summary.py from the
cached NOAA files). Each state file lists the winter events with at least one
death, and under each event a "people" list: one entry per row in NOAA's
fatality files (place of death, age, sex, direct or indirect). NOAA publishes
no names, so there are none here.

What a row is: one person record from NOAA's fatality files, attached to a
winter event in the state files. NOAA's event totals (DEATHS_DIRECT +
DEATHS_INDIRECT on the event) are a separate count and do not always match the
number of person records, so both are written down and neither is passed off
as the other.

Output (short keys so the front page stays light):
  events: [id, date, state index, type index], sorted by date then id
  rows:   [event index, place index, age or null, sex code, direct 1/0],
          in event order, so the wall reads in date order
  places: [NOAA's place label, group index]
  groups: the four colours on the wall and which NOAA labels go in each

Usage: python3 tools/build_people.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATES = ROOT / "site" / "data" / "states"
OUT = ROOT / "site" / "data" / "people.json"

# The four colours on the wall. Every NOAA place label not named here goes to
# "other", so no label is ever dropped.
GROUPS = [
    {"key": "vehicle", "label": "In a vehicle", "noaa": ["Vehicle/Towed Trailer"]},
    {"key": "outside", "label": "Outside", "noaa": ["Outside/Open Areas"]},
    {"key": "home", "label": "At home", "noaa": ["Permanent Home", "Mobile/Trailer Home"]},
    {"key": "other", "label": "Other or unknown", "noaa": []},
]
SEX = {None: 0, "M": 1, "F": 2}


def group_of(label):
    for index, group in enumerate(GROUPS[:-1]):
        if label in group["noaa"]:
            return index
    return len(GROUPS) - 1


def load_states():
    """(name, slug, events) for each state file, in file-name order."""
    out = []
    for path in sorted(STATES.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        out.append((data["state"], path.stem, data["events"]))
    return out


def build(states):
    flat = []
    for state_index, (_name, _slug, events) in enumerate(states):
        for event in events:
            flat.append((event["date"], event["id"], state_index, event))
    flat.sort(key=lambda item: (item[0], int(item[1]) if item[1].isdigit() else 0, item[1]))

    types, type_index = [], {}
    places, place_index = [], {}
    events_out, rows = [], []
    event_deaths = 0
    for date, event_id, state_index, event in flat:
        kind = event["type"]
        if kind not in type_index:
            type_index[kind] = len(types)
            types.append(kind)
        event_deaths += event["deaths_direct"] + event["deaths_indirect"]
        people = event.get("people") or []
        if not people:
            continue  # NOAA gave a death total but no person rows: no square
        events_out.append([event_id, date, state_index, type_index[kind]])
        for person in people:
            label = person["place"] or "Unknown"
            if label not in place_index:
                place_index[label] = len(places)
                places.append([label, group_of(label)])
            rows.append([
                len(events_out) - 1,
                place_index[label],
                person["age"],
                SEX.get(person["sex"], 0),
                1 if person["direct"] else 0,
            ])

    groups = []
    for index, group in enumerate(GROUPS):
        labels = [label for label, g in places if g == index]
        groups.append({"key": group["key"], "label": group["label"], "noaa": labels})

    dates = [events_out[row[0]][1] for row in rows]
    return {
        "source": ("NOAA NCEI Storm Events Database, fatality files (one row per person), "
                   "for winter event types with at least one death, 1996 to 2026. Public domain. "
                   "Built by tools/build_people.py from site/data/states/*.json."),
        "note": ("Each row is one person record in NOAA's fatality files. NOAA publishes no names. "
                 "The date is the event's begin date. NOAA's event death totals are a separate "
                 "count and do not always match the number of person records."),
        "count": len(rows),
        "event_deaths": event_deaths,
        "first": dates[0] if dates else None,
        "last": dates[-1] if dates else None,
        "groups": groups,
        "places": places,
        "sex": ["not given", "Male", "Female"],
        "states": [[name, slug] for name, slug, _events in states],
        "types": types,
        "events": events_out,
        "columns": ["event", "place", "age", "sex", "direct"],
        "rows": rows,
    }


def main():
    people = build(load_states())
    OUT.write_text(json.dumps(people, separators=(",", ":")), encoding="utf-8")
    print("people.json: %d person records, %d bytes" % (people["count"], OUT.stat().st_size))


if __name__ == "__main__":
    main()
