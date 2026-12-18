from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.road_editions import publish


class RoadEditions(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "mobile.json"
        self.first = dict(sha256="a"*64, processed="2026-12-17", regions={
            "NS": dict(fileDate="2026-05-29", segments=20, rows=35, tiles=["omitted"])})
        self.second = dict(sha256="b"*64, processed="2026-12-18", regions={
            "NS": dict(fileDate="2026-12-03", segments=22, rows=38, providerSegments={"A":20,"B":18})})

    def test_reorder_recheck_and_same_date_revision(self):
        publish(self.first,self.path,True)
        output = publish(self.second,self.path,True)
        self.assertEqual(len(output),2)
        self.assertNotIn("tiles",output[0]["regions"]["NS"])
        self.assertNotIn("providerSegments",output[0]["regions"]["NS"])
        recheck = dict(self.second,processed="2026-12-20")
        self.assertEqual(publish(recheck,self.path,True),output)
        revision = dict(recheck,sha256="c"*64)
        self.assertEqual(len(publish(revision,self.path,False)),3)
        self.assertEqual(len(publish(recheck,self.path,False)),2)

    def test_invalid_counts_or_rollback_do_not_replace_last_known_totals(self):
        publish(self.first,self.path,True)
        publish(self.second,self.path,True)
        saved = self.path.read_bytes()
        with self.assertRaises(ValueError):
            publish(self.first,self.path,True)
        for change in [dict(segments=10),dict(segments=90),dict(fileDate="2026-01-03"),
                       dict(rows=42),dict(providerSegments={"A":45}),dict(providerSegments={"A":1})]:
            altered = deepcopy(self.second)
            altered["regions"]["NS"].update(change)
            with self.assertRaises(ValueError):
                publish(altered,self.path,True)
        truncated = deepcopy(self.second)
        truncated["sha256"] = "c"*64
        truncated["regions"]["NS"].update(rows=12,segments=10,providerSegments={"A":10})
        with self.assertRaises(ValueError):
            publish(truncated,self.path,True)
        self.assertEqual(self.path.read_bytes(),saved)
