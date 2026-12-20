"""Tests for tools/build_extras.py. Run: python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import build_extras as extras  # noqa: E402


def event(account, scope="event", deaths=1, area="Cook", date="2020-01-05"):
    return {"account": account, "account_scope": scope, "deaths_direct": deaths,
            "deaths_indirect": 0, "area": area, "date": date}


class ExtrasTest(unittest.TestCase):
    def test_word_counts_only_use_event_accounts_and_count_each_once(self):
        events = [
            event("Died of hypothermia. Hypothermia again.", deaths=2),
            event("Hypothermia in the wider storm text.", scope="episode"),
            event("He was shoveling snow and had a heart attack."),
        ]
        result = extras.word_counts(events)
        by_word = {row["word"]: row for row in result["words"]}
        self.assertEqual(result["accounts_searched"], 2)
        self.assertEqual(by_word["hypothermia"]["accounts"], 1)
        self.assertEqual(by_word["hypothermia"]["deaths_in_those_events"], 2)
        self.assertEqual(by_word["shoveling snow"]["accounts"], 1)
        self.assertEqual(by_word["heart attack"]["accounts"], 1)
        self.assertEqual(by_word["avalanche"]["accounts"], 0)

    def test_cook_gap_lines_up_years_and_matches_cook_by_whole_word(self):
        cook = {"by_year": {"2019": 9, "2020": 80, "2021": 83, "2022": 5}, "cold_related_total": 177,
                "first_cold_related_death": "2019-10-31",
                "by_month": {}, "by_sex": {}, "by_age_band": {}, "source": {}}
        illinois = [
            event("", area="Cook", date="2020-01-05", deaths=2),
            event("", area="Cookson Hills", date="2020-02-01", deaths=1),
            event("", area="Lake", date="2021-01-01", deaths=3),
            event("", area="Cook", date="2013-01-01", deaths=9),
        ]
        gap = extras.cook_gap(illinois, cook, noaa_last_complete_year=2021)
        self.assertEqual(gap["medical_examiner"]["total"], 163)
        self.assertEqual(gap["noaa"], {"illinois_total": 6, "cook_county_total": 2})
        self.assertEqual(gap["by_year"][0], {"year": "2020", "medical_examiner_cook_county": 80,
                                             "noaa_illinois": 3, "noaa_cook_county": 2})
        self.assertEqual(gap["years"], ["2020", "2021"])


class FindingsTest(unittest.TestCase):
    def test_readme_findings_match_the_data_files(self):
        import build_findings
        text = build_findings.README.read_text(encoding="utf-8")
        block = text.split(build_findings.START, 1)[1].split(build_findings.END, 1)[0].strip()
        self.assertEqual(block, build_findings.findings())

    def test_site_totals_are_consistent(self):
        import json
        data = extras.ROOT / "site" / "data"
        states = json.loads((data / "states.json").read_text(encoding="utf-8"))
        self.assertEqual(sum(row["deaths"] for row in states["states"]), states["totals"]["deaths"])
        events = 0
        deaths = 0
        for row in states["states"]:
            one = json.loads((data / "states" / (row["slug"] + ".json")).read_text(encoding="utf-8"))
            self.assertEqual(one["count"], row["fatal_events"])
            events += one["count"]
            deaths += sum(e["deaths_direct"] + e["deaths_indirect"] for e in one["events"])
        self.assertEqual(deaths, states["totals"]["deaths"])
        texas = json.loads((data / "gap_texas_2021.json").read_text(encoding="utf-8"))
        self.assertEqual(texas["difference"], texas["state_report"]["total"] - texas["noaa"]["total"])
        self.assertEqual(sum(c["state_report"] for c in texas["counties"]), texas["state_report"]["total"])
        cook = json.loads((data / "gap_cook_county.json").read_text(encoding="utf-8"))
        self.assertEqual(sum(y["medical_examiner_cook_county"] for y in cook["by_year"]),
                         cook["medical_examiner"]["total"])
        self.assertEqual(sum(y["noaa_illinois"] for y in cook["by_year"]), cook["noaa"]["illinois_total"])

    def test_every_guidance_quote_names_a_listed_source(self):
        import json
        guidance = json.loads((extras.ROOT / "site" / "data" / "guidance.json").read_text(encoding="utf-8"))
        for group in guidance["groups"]:
            self.assertTrue(group["quotes"])
            for quote in group["quotes"]:
                self.assertIn(quote["source"], guidance["sources"])
                self.assertTrue(guidance["sources"][quote["source"]]["url"].startswith("https://"))


if __name__ == "__main__":
    unittest.main()
