import unittest
from scripts.editions import compare


class Editions(unittest.TestCase):
    def test_gaps(self):
        self.assertEqual(
            compare(
                dict(a=0, b=4, c=None, d=2, e=1, f=None),
                dict(a=1, b=3, c=0, e=1, f=None),
            ),
            dict(
                higher=1,
                lower=1,
                gained_measure=1,
                lost_measure=1,
                unchanged=1,
                unknown=1,
            ),
        )
