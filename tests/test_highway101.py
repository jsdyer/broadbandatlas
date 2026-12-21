import gzip
import json
import unittest
from scripts.highway101 import REFERENCE, match, length


class Highway101(unittest.TestCase):
    def test_ambiguous_parallel_and_cross_road(self):
        segment = (-20, 0, 20, 0, 7, ('Bell',))
        crossing = (0, 0, 0, 150, 8, ('Other',))
        parallel = (-20, 1, 20, 1, 9, ('Other',))
        for heading in [(1, 0), (-1, 0)]:
            self.assertEqual(match((0, 0), heading, [segment, crossing]), (7, ('Bell',)))
            self.assertEqual(match((0, 0), heading, [crossing]), (None, ()))
            self.assertEqual(match((0, 13), heading, [segment]), (None, ()))
            self.assertEqual(match((0, 0), heading, [parallel, segment]), (None, ()))

    def test_road_distances_increase_and_connect(self):
        reference = json.loads(gzip.decompress(REFERENCE.read_bytes()))
        for d in ('WB', 'EB'):
            line = reference[d]['line']
            for a,b in zip(line,line[1:]):
                self.assertGreater(b[2], a[2])
                chord = length([a[0]/1e6,a[1]/1e6],[b[0]/1e6,b[1]/1e6])
                self.assertAlmostEqual(chord,b[2]-a[2],delta=.15)
            self.assertGreater(len(reference[d]['exits']), 28)
