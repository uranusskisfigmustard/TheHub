"""Synthetic service contracts, no HTTP requests or real campaign data."""
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

spec=importlib.util.spec_from_file_location("smoke",Path(__file__).with_name("check-live-service.py"))
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)

class SmokeTests(unittest.TestCase):
    def test_wrapper_preserves_newline_and_rejects_wrong_id(self):
        raw='window.top.postMessage('+json.dumps({"source":"mothership-contract-service-post","requestId":"r","payload":{"ok":True,"text":"one\ntwo"}})+', "*");'
        self.assertEqual(s.decode_response(raw,"r")["text"],"one\ntwo")
        nested=json.dumps(raw)
        self.assertEqual(s.decode_response(nested,"r")["text"],"one\ntwo")
        with self.assertRaises(ValueError):s.decode_response(raw,"wrong")
    def test_route_allowlist_before_network(self):
        with patch.object(s.urllib.request,"urlopen") as network:
            with self.assertRaises(ValueError):s.request("wardenclose")
            network.assert_not_called()
    def test_auth_rejection_and_public_fields(self):
        s.validate("wardenpreview",{"ok":False,"error":"Warden authentication required."})
        with self.assertRaises(ValueError):s.validate("wardenpreview",{"ok":True})
        with self.assertRaises(ValueError):s.validate("wardenpreview",{"ok":False,"error":"Warden authentication required.","data":[]})
        s.validate("jobsfeed",{"ok":True,"jobs":[{"Job ID":"fixture","Title":"Example"}]})
        with self.assertRaises(ValueError):s.validate("jobsfeed",{"ok":True,"jobs":[{"Job ID":"fixture","Title":"Example","Private":"x"}]})
    def test_repair_estimates_can_change(self):
        items=[dict(id=x,system="Fixture",estimate=42,completion=0,status="Repair",effect="Fixture") for x in s.SHIP_IDS]
        data={"ok":True,"data":{"asOf":"2237-354","items":items}}
        s.validate("shiprepairsfeed",data)
        items[0]["estimate"]=1234
        s.validate("shiprepairsfeed",data)
        items[0]["completion"]=101
        with self.assertRaises(ValueError):s.validate("shiprepairsfeed",data)

if __name__=="__main__":unittest.main()
