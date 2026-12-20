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
        cook = {"by_year": {"2020": 80, "2021": 83}, "cold_related_total": 163,
                "by_month": {}, "by_sex": {}, "by_age_band": {}, "source": {}}
        illinois = [
            event("", area="Cook", date="2020-01-05", deaths=2),
            event("", area="Cookson Hills", date="2020-02-01", deaths=1),
            event("", area="Lake", date="2021-01-01", deaths=3),
            event("", area="Cook", date="2013-01-01", deaths=9),
        ]
        gap = extras.cook_gap(illinois, cook)
        self.assertEqual(gap["noaa"], {"illinois_total": 6, "cook_county_total": 2})
        self.assertEqual(gap["by_year"][0], {"year": "2020", "medical_examiner_cook_county": 80,
                                             "noaa_illinois": 3, "noaa_cook_county": 2})
        self.assertEqual(gap["years"], ["2020", "2021"])


if __name__ == "__main__":
    unittest.main()
