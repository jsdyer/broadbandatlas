import unittest
from scripts.fcc_editions import editions


class FilingEditions(unittest.TestCase):
    def test_preserves_two_series_on_one_date(self):
        availability = {"data_type": "availability", "as_of_date": "2025-12-31"}
        challenge = {**availability, "data_type": "challenge"}
        rows = editions({"data": [availability, challenge, availability]})
        self.assertEqual({(r["as_of"], r["type"]) for r in rows},
                         {("2025-12-31", "challenge"), ("2025-12-31", "availability")})
        self.assertEqual(len(rows), 2)
        with self.assertRaises(ValueError):
            editions({"data": []})
