import json
from pathlib import Path
import unittest


class Geography(unittest.TestCase):
    def test_published_state_denominators_and_speeds(self):
        path = Path(__file__).resolve().parents[1] / "web/sources/fcc-summary.json"
        data = json.loads(path.read_text())
        self.assertGreaterEqual(len(data["states"]), 51)
        self.assertIn("100_20", data["tiers"])
        for areas in data["states"].values():
            self.assertIn("Any Terrestrial", areas["Total"]["shares"])
            for group in areas.values():
                self.assertGreater(group["units"], 0)
                for values in group["shares"].values():
                    self.assertEqual(len(values), len(data["tiers"]))
                    self.assertTrue(all(0 <= v <= 1 for v in values))
                    self.assertEqual(sorted(values, reverse=True), values)
