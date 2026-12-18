import gzip,json,sqlite3,struct,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from roads import province,vertices

class Roads(unittest.TestCase):
    def test_one_segment_many_providers(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript("""
        create table gpkg_spatial_ref_sys(srs_id,definition);
        insert into gpkg_spatial_ref_sys values(4326,'EPSG:4326');
        create table gpkg_geometry_columns(srs_id,table_name);
        insert into gpkg_geometry_columns values(4326,'ISProads_routesFSI');
        create table ISProads_routesFSI(road_id_route,name_nom,speed_vitesse,geom,technology);
        """)
        geom=b'GP\0\1'+struct.pack('<IBII4d',4326,1,2,2,-123,49,-122.999,49)
        for name in ['A','B','C','A']:
            db.execute("insert into ISProads_routesFSI values(7,?,null,?,'Mobile Wireless')",(name,geom))
        db.execute("insert into ISProads_routesFSI values(7,'F','50_10',?,'Fixed Wireless')",(geom,))
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/'out'
            info=province(db,dest)
            self.assertEqual((info['segments'],info['rows']),(1,4))
            self.assertEqual(info['providerSegments'],{'A':1,'B':1,'C':1})
            self.assertEqual(json.loads(gzip.decompress(next(dest.glob('*.gz')).read_bytes()))[1],[0,1,2])
            db.execute("update ISProads_routesFSI set speed_vitesse='5_1'")
            with self.assertRaises(ValueError):province(db,Path(d)/'other')
        with self.assertRaises(ValueError):vertices(geom[:-1])
