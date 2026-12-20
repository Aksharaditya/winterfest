"""Fetch counts of cold-related deaths from the Cook County Medical Examiner.

Source: Cook County (Illinois) Medical Examiner Case Archive, open data,
licence "Public Domain". https://datacatalog.cookcountyil.gov/d/cjeq-bs86

Only COUNTS are requested (by year, month, age band and sex). No individual
case rows, names or addresses are downloaded or stored.

Writes data/official/cook_county_cold.json. Safe to re-run.

Usage: python3 tools/fetch_cook_county.py
"""
import json
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

API = "https://datacatalog.cookcountyil.gov/resource/cjeq-bs86.json"
OUT = Path(__file__).resolve().parent.parent / "data" / "official" / "cook_county_cold.json"
COLD = "cold_related=true"


def query(**params):
    url = API + "?" + urllib.parse.urlencode({"$" + key: value for key, value in params.items()})
    request = urllib.request.Request(url, headers={"User-Agent": "winterfest-student-project"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def counts(expression, label):
    rows = query(select=f"{expression} as {label}, count(*) as n", where=COLD,
                 group=label, order=label)
    return {str(row.get(label, "Unknown")): int(row["n"]) for row in rows}


def age_bands():
    bands = [("0-17", "age < 18"), ("18-39", "age >= 18 AND age < 40"),
             ("40-59", "age >= 40 AND age < 60"), ("60-79", "age >= 60 AND age < 80"),
             ("80+", "age >= 80"), ("Unknown", "age IS NULL")]
    result = {}
    for name, clause in bands:
        rows = query(select="count(*) as n", where=f"{COLD} AND {clause}")
        result[name] = int(rows[0]["n"])
    return result


def main():
    total = int(query(select="count(*) as n", where=COLD)[0]["n"])
    all_cases = int(query(select="count(*) as n")[0]["n"])
    span = query(select="min(death_date) as first, max(death_date) as last", where=COLD)[0]
    data = {
        "source": {
            "name": "Cook County Medical Examiner Case Archive",
            "url": "https://datacatalog.cookcountyil.gov/d/cjeq-bs86",
            "licence": "Public Domain (as stated on the dataset)",
            "fetched": date.today().isoformat(),
            "note": "Counts of cases the Medical Examiner flagged as cold related. "
                    "Counts only: no case rows are stored.",
        },
        "all_cases_in_archive": all_cases,
        "cold_related_total": total,
        "first_cold_related_death": span["first"][:10],
        "last_cold_related_death": span["last"][:10],
        "by_year": counts("date_extract_y(death_date)", "year"),
        "by_month": counts("date_extract_m(death_date)", "month"),
        "by_sex": counts("gender", "gender"),
        "by_age_band": age_bands(),
    }
    assert sum(data["by_year"].values()) == total, "year counts do not add up"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    print("wrote", OUT.name, "cold related:", total, "of", all_cases, "cases")


if __name__ == "__main__":
    main()
