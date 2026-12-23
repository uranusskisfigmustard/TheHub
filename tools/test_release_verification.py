"""Offline negative tests; no network or campaign records."""
import importlib.util
import tempfile
import unittest
from pathlib import Path

spec=importlib.util.spec_from_file_location("release",Path(__file__).with_name("check-production.py"))
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)

class ReleaseTests(unittest.TestCase):
    def test_paths_and_inline(self):
        self.assertEqual(r.local_path("./"),"index.html")
        self.assertEqual(r.local_path("asset.js?v=7"),"asset.js")
        self.assertIsNone(r.local_path("https://example.invalid/a.js"))
        with self.assertRaises(ValueError):r.local_path("../private.js")
        p=r.Page();p.feed('<script src="a.js"></script><script>const a=1;</script><link rel="stylesheet" href="x.css">')
        self.assertEqual(p.refs,["a.js","x.css"])
        self.assertEqual(p.scripts,["const a=1;"])
    def test_invalid_json_and_dates(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"f.json";p.write_text('{"a":1,"a":2}')
            with self.assertRaises(ValueError):r.read_json(p)
        for value in ("2237-000","2237-366","invalid"):
            with self.assertRaises(ValueError):r.stamp(value)
        self.assertEqual(str(r.stamp("2237-354")),"2026-12-20")
        self.assertEqual(str(r.stamp("2239-060")),"2028-02-29")
        self.assertEqual(str(r.stamp("2239-366")),"2028-12-31")
    def test_warden_order(self):
        source=(r.ROOT/"warden.html").read_text()
        r.check_warden(source)
        for change in (source.replace("hub-access.css","wrong.css"),
                       source.replace("hub-dialog.js","wrong.js"),
                       source.replace("warden-api.js","wrong.js"),
                       source.replace("warden/briefing.js","warden/dashboard.js"),
                       source.replace("defer","async",1),
                       source.replace("warden-api.js","https://fixture.invalid/warden-api.js"),
                       source+'<script defer src="warden-api.js"></script>',
                       source+'<script>document.write(1)</script>'):
            with self.assertRaises(ValueError):
                r.check_warden(change)
    def test_missing_release_asset(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/"player-routes.js").write_text("{id:'home',label:'Home',href:'./'}")
            with self.assertRaisesRegex(ValueError,"Missing release asset"):
                r.release_graph(root)
    def test_isolated_home(self):
        r.check_home()
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for file in ["player-routes.js",*r.page_roots()]:
                (root/file).write_bytes((r.ROOT/file).read_bytes())
            target=root/"purchases.html"
            target.write_text(target.read_text()+'<script src="home.js"></script>')
            with self.assertRaisesRegex(ValueError,"Home script outside"):
                r.check_home(root)
    def test_live_checkout_graph(self):
        graph,_=r.release_graph()
        self.assertIn("warden-api.js",graph)
        self.assertIn("warden/briefing.js",graph)
        self.assertNotIn("warden-base-v1.html",graph)
        self.assertTrue(set(r.WARDEN_ASSETS)<=set(graph))
        self.assertIn("data/hub-news.json",graph)
        self.assertTrue(set(r.contact_assets(r.ROOT)) <= set(graph))
        self.assertIn("hub-data.js",graph)
        self.assertTrue({"index.html","board.html","home.css","home.js","life-support.svg",
                         "microscope.svg","sidearm.svg","news-feed.js"} <= set(graph))
        r.validate_snapshots()

if __name__=="__main__":unittest.main()
