"""Tests for the storm data scripts. Run: python3 -m unittest discover tests"""
import csv
import gzip
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import build_storm_summary as build  # noqa: E402
import fetch_storm_events as fetch  # noqa: E402

DETAILS = ["EVENT_ID", "STATE", "YEAR", "EVENT_TYPE", "DEATHS_DIRECT",
           "DEATHS_INDIRECT", "EVENT_NARRATIVE", "EPISODE_NARRATIVE",
           "BEGIN_DATE_TIME", "CZ_NAME"]
FATALITIES = ["EVENT_ID", "FATALITY_AGE", "FATALITY_SEX", "FATALITY_LOCATION",
              "FATALITY_TYPE"]


def write_gz(path, header, records):
    with gzip.open(path, "wt", encoding="latin-1", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(header)
        writer.writerows(records)


class StormSummaryTest(unittest.TestCase):
    def setUp(self):
        self.folder = Path(tempfile.mkdtemp())
        # An older issue of 2021 that must be ignored in favour of the newer one.
        write_gz(self.folder / "StormEvents_details-ftp_v1.0_d2021_c20220101.csv.gz",
                 DETAILS, [["1", "TEXAS", "2021", "Winter Storm", "9", "9", "old", "", "15-FEB-21 06:00:00", "HARRIS"]])
        write_gz(self.folder / "StormEvents_details-ftp_v1.0_d2021_c20260101.csv.gz",
                 DETAILS, [
                     ["1", "TEXAS", "2021", "Winter Storm", "2", "1", "", "ice on  roads", "15-FEB-21 06:00:00", "HARRIS"],
                     ["2", "TEXAS", "2021", "Tornado", "5", "0", "not winter", "", "15-FEB-21 06:00:00", "HARRIS"],
                     ["3", "NEW YORK", "2021", "Blizzard", "0", "0", "snow", "", "01-JAN-21 06:00:00", "ERIE"],
                 ])
        write_gz(self.folder / "StormEvents_fatalities-ftp_v1.0_d2021_c20260101.csv.gz",
                 FATALITIES, [
                     ["1", "70", "M", "Vehicle/Towed Trailer", "D"],
                     ["1", "", "F", "Permanent Home", "I"],
                     ["2", "30", "M", "Outside/Open Areas", "D"],
                 ])

    def test_counts_winter_rows_from_newest_file_only(self):
        summary = build.summarise(build.newest_per_year(self.folder))
        totals = summary["totals"]
        self.assertEqual(totals["events"], 2)
        self.assertEqual(totals["events_with_narrative"], 1)
        self.assertEqual(totals["deaths"], 3)
        self.assertEqual(totals["fatality_rows"], 2)
        self.assertEqual(summary["deaths_by_state"], {"Texas": 3})
        self.assertEqual(summary["place_of_death"],
                         {"Vehicle/Towed Trailer": 1, "Permanent Home": 1})
        self.assertEqual(summary["age_band"], {"60-79": 1, "Unknown": 1})

    def test_fatal_events_keep_noaa_words_and_people(self):
        events = build.fatal_events(build.newest_per_year(self.folder))
        self.assertEqual(len(events), 1)
        event = events[0]
        self.assertEqual(event["date"], "2021-02-15")
        self.assertEqual(event["state"], "Texas")
        self.assertEqual(event["account"], "ice on roads")
        self.assertEqual(event["account_scope"], "episode")
        self.assertEqual([p["place"] for p in event["people"]],
                         ["Vehicle/Towed Trailer", "Permanent Home"])
        self.assertEqual(event["people"][0]["age"], 70)
        self.assertIsNone(event["people"][1]["age"])

    def test_state_index_matches_summary(self):
        files = build.newest_per_year(self.folder)
        summary = build.summarise(files)
        index = build.state_index(summary, build.fatal_events(files))
        self.assertEqual(len(index), 1)
        self.assertEqual(index[0]["slug"], "texas")
        self.assertEqual(index[0]["deaths"], 3)
        self.assertEqual(index[0]["fatal_events"], 1)
        self.assertEqual(build.slug("New York"), "new-york")

    def test_texas_gap_matches_zones_to_counties_by_whole_word(self):
        fatal = build.fatal_events(build.newest_per_year(self.folder))
        fatal[0]["area"] = "Inland Harris"
        official = {"total": 10, "by_cause": {}, "source": {},
                    "by_county": {"Harris": 6, "Harrison": 4}}
        gap = build.texas_gap(fatal, official)
        self.assertEqual(gap["noaa"]["total"], 3)
        self.assertEqual(gap["difference"], 7)
        by_name = {row["county"]: row["noaa"] for row in gap["counties"]}
        self.assertEqual(by_name, {"Harris": 3, "Harrison": 0})

    def test_official_texas_table_adds_up(self):
        import json
        official = json.loads(build.OFFICIAL.read_text(encoding="utf-8"))
        self.assertEqual(sum(official["by_county"].values()), official["total"])
        self.assertEqual(sum(official["by_cause"].values()), official["total"])
        self.assertEqual(len(official["by_county"]), official["counties_with_deaths"])

    def test_fetch_picks_newest_stamp_per_year(self):
        listing = (
            "StormEvents_details-ftp_v1.0_d2020_c20210101.csv.gz "
            "StormEvents_details-ftp_v1.0_d2020_c20250101.csv.gz "
            "StormEvents_fatalities-ftp_v1.0_d2020_c20250101.csv.gz "
            "StormEvents_details-ftp_v1.0_d1990_c20250101.csv.gz"
        )
        self.assertEqual(fetch.latest_files(listing, 1996, 2026), [
            "StormEvents_details-ftp_v1.0_d2020_c20250101.csv.gz",
            "StormEvents_fatalities-ftp_v1.0_d2020_c20250101.csv.gz",
        ])


if __name__ == "__main__":
    unittest.main()
