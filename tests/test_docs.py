"""The documents must agree with the data, and the pages must not link to nothing.

Run: python3 -m unittest discover tests
"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA = SITE / "data"

DOCS = [
    ROOT / "README.md",
    ROOT / "docs" / "SUBMISSION-DRAFT.md",
    ROOT / "docs" / "DEMO-SCRIPT-DRAFT.md",
    SITE / "index.html",
    SITE / "app.html",
    SITE / "record.html",
    SITE / "method.html",
]

# Numbers that are not figures from the record: an emergency number, seconds in
# a quoted study, megabytes, a port, and pixel or time values in page markup.
NOT_FROM_THE_RECORD = {911, 300, 340, 8000}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def numbers_in_the_data():
    """Every figure a document is allowed to state about the record."""
    allowed = set()
    states = load("states.json")
    allowed.update(states["totals"].values())
    allowed.update(states["place_of_death"].values())
    allowed.add(sum(row["fatal_events"] for row in states["states"]))
    for row in states["states"]:
        allowed.add(row["deaths"])
        allowed.add(row["fatal_events"])
    texas = load("gap_texas_2021.json")
    allowed.update([texas["state_report"]["total"], texas["noaa"]["total"], texas["difference"]])
    allowed.update(texas["state_report"]["by_cause"].values())
    for county in texas["counties"]:
        allowed.update([county["state_report"], county["noaa"]])
    cook = load("gap_cook_county.json")
    allowed.update([cook["medical_examiner"]["total"], cook["medical_examiner"]["total_all_dates"]])
    allowed.update(cook["noaa"].values())
    for year in cook["by_year"]:
        allowed.update([year["medical_examiner_cook_county"], year["noaa_illinois"], year["noaa_cook_county"]])
    months = cook["medical_examiner"]["by_month"]
    allowed.add(sum(months.get(m, 0) for m in ("4", "5", "6", "9", "10")))
    words = load("words.json")
    allowed.add(words["accounts_searched"])
    for row in words["words"]:
        allowed.update([row["accounts"], row["deaths_in_those_events"]])
    return allowed


def visible_text(path):
    """The words a reader sees: no tags, links, code, scripts or styles."""
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"<(script|style|svg)\b.*?</\1>", " ", text, flags=re.S)
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    text = re.sub(r"`[^`]*`", " ", text)
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"\]\([^)]*\)", "]", text)
    text = re.sub(r"<[^>]+>", " ", text)
    return text


def figures(text):
    """Whole numbers of three or more digits, skipping decimals and years."""
    found = []
    for match in re.finditer(r"(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d.]|,\d)|(?<![\d.,])\d{3,}(?![\d]|\.\d|,\d)", text):
        value = int(match.group(0).replace(",", ""))
        if "," not in match.group(0) and 1900 <= value <= 2100:
            continue  # a year
        found.append(value)
    return found


class DocsTest(unittest.TestCase):
    def test_every_figure_in_the_documents_is_in_the_data(self):
        allowed = numbers_in_the_data() | NOT_FROM_THE_RECORD
        for path in DOCS:
            for value in figures(visible_text(path)):
                self.assertIn(value, allowed, f"{path.name} states {value:,}, which is not in the data files")

    def test_the_headline_figures_are_stated_where_they_should_be(self):
        states = load("states.json")
        texas = load("gap_texas_2021.json")
        cook = load("gap_cook_county.json")
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        for value in (states["totals"]["events"], states["totals"]["deaths"], texas["state_report"]["total"],
                      texas["noaa"]["total"], cook["medical_examiner"]["total"], cook["noaa"]["illinois_total"]):
            self.assertIn(f"{value:,}", readme)
        method = (SITE / "method.html").read_text(encoding="utf-8")
        self.assertIn(f"{states['totals']['events']:,}", method)
        self.assertIn(f"{states['totals']['fatality_rows']:,}", method)

    def test_no_page_claims_individual_records_are_a_subset_of_the_totals(self):
        # In some states NOAA's individual death records outnumber its event totals,
        # so "X of the Y deaths" would be false. The pages must not say it.
        states = load("states.json")
        more_records = [row["state"] for row in states["states"]
                        if sum(row["place_of_death"].values()) > row["deaths"]]
        self.assertTrue(more_records, "expected at least one state where the two files disagree")
        script = (SITE / "js" / "app.js").read_text(encoding="utf-8")
        self.assertNotIn(" of the \" + number(deaths)", script)

    def test_every_local_link_in_the_pages_exists(self):
        for page in sorted(SITE.glob("*.html")):
            html = page.read_text(encoding="utf-8")
            for target in re.findall(r'(?:href|src)="([^"]+)"', html):
                if re.match(r"(https?:|mailto:|data:|#)", target):
                    continue
                local = target.split("#")[0].split("?")[0]
                if not local:
                    continue
                self.assertTrue((SITE / local).exists(), f"{page.name} links to {target}, which does not exist")

    def test_the_map_has_a_shape_for_every_state_in_the_record(self):
        svg = (SITE / "img" / "us-states.svg").read_text(encoding="utf-8")
        shapes = set(re.findall(r'data-slug="([^"]+)"', svg))
        for row in load("states.json")["states"]:
            self.assertIn(row["slug"], shapes, f"no map shape for {row['state']}")

    def test_readme_images_and_files_exist(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        for target in re.findall(r"!\[[^\]]*\]\(([^)]+)\)", readme):
            self.assertTrue((ROOT / target).exists(), f"README shows {target}, which does not exist")
        for target in re.findall(r"`((?:site|tools|tests|docs|data)/[^`*]+?)`", readme):
            self.assertTrue((ROOT / target).exists(), f"README mentions {target}, which does not exist")

    def test_hidden_always_wins_on_every_page(self):
        # The first version broke because a style rule overrode the hidden attribute.
        css = (SITE / "css" / "test.css").read_text(encoding="utf-8")
        self.assertIn("[hidden] { display: none !important; }", css)
        # Decoration wider than the screen once pushed the top bar off the edge.
        self.assertIn("overflow-x: hidden", css)
        self.assertIn("overflow-x: clip", css)
        for page in sorted(SITE.glob("*.html")):
            if page.name == "reel.html":
                continue
            self.assertIn("css/test.css", page.read_text(encoding="utf-8"), page.name)


if __name__ == "__main__":
    unittest.main()
