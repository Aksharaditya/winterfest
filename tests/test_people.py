"""Tests for site/data/people.json. Run: python3 -m unittest discover tests"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_people as build  # noqa: E402

PEOPLE = ROOT / "site" / "data" / "people.json"


class PeopleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(PEOPLE.read_text(encoding="utf-8"))
        cls.states = build.load_states()

    def test_count_matches_state_files(self):
        expected = sum(len(event.get("people") or [])
                       for _name, _slug, events in self.states for event in events)
        self.assertEqual(self.data["count"], expected)
        self.assertEqual(len(self.data["rows"]), expected)

    def test_event_totals_are_kept_separate(self):
        expected = sum(event["deaths_direct"] + event["deaths_indirect"]
                       for _name, _slug, events in self.states for event in events)
        self.assertEqual(self.data["event_deaths"], expected)

    def test_every_row_has_a_known_place(self):
        places = self.data["places"]
        groups = len(self.data["groups"])
        self.assertEqual(groups, 4)
        for row in self.data["rows"]:
            self.assertTrue(0 <= row[1] < len(places), row)
            self.assertTrue(0 <= places[row[1]][1] < groups, row)

    def test_every_place_label_is_in_one_group(self):
        labels = [label for group in self.data["groups"] for label in group["noaa"]]
        self.assertEqual(sorted(labels), sorted(label for label, _g in self.data["places"]))

    def test_rows_are_valid_and_in_date_order(self):
        events = self.data["events"]
        states = self.data["states"]
        last = ""
        for row in self.data["rows"]:
            event = events[row[0]]
            self.assertTrue(0 <= event[2] < len(states))
            self.assertGreaterEqual(event[1], last)
            last = event[1]
            self.assertIn(row[3], (0, 1, 2))
            self.assertIn(row[4], (0, 1))
            self.assertTrue(row[2] is None or isinstance(row[2], int))

    def test_slugs_point_at_state_files(self):
        for _name, slug in self.data["states"]:
            self.assertTrue((ROOT / "site" / "data" / "states" / (slug + ".json")).exists(), slug)

    def test_file_is_fresh(self):
        self.assertEqual(build.build(self.states), self.data)


if __name__ == "__main__":
    unittest.main()
