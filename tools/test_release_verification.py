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
        self.assertEqual(str(r.stamp("2237-354")),"2237-12-20")
    def test_loader_order(self):
        source="const base='base.html';const styles=['a.css'];const scripts=['warden-api.js?v=1','warden-post-bridge.js?v=1','p.js'];"
        self.assertEqual(len(r.warden_loader_refs(source)),5)
        with self.assertRaises(ValueError):
            r.warden_loader_refs(source.replace("warden-api.js","wrong.js"))
    def test_missing_release_asset(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/"player-routes.js").write_text("{id:'home',label:'Home',href:'./'}")
            with self.assertRaisesRegex(ValueError,"Missing release asset"):
                r.release_graph(root)
    def test_live_checkout_graph(self):
        graph,_=r.release_graph()
        self.assertIn("warden-api.js",graph)
        self.assertIn("warden-base-v1.html",graph)
        self.assertIn("data/hub-news.json",graph)
        r.validate_snapshots()

if __name__=="__main__":unittest.main()
