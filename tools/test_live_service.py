"""Synthetic service contracts, no HTTP requests or real campaign data."""
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

spec=importlib.util.spec_from_file_location("smoke",Path(__file__).with_name("check-live-service.py"))
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)

class SmokeTests(unittest.TestCase):
    def test_gsc_setup_requires_warden_denial_without_setup_data(self):
        denied = dict(ok=False, error="Warden authentication required.")
        s.validate("gscsetup", denied)
        s.validate("gscsetup", dict(ok=False, error="Invalid Warden session."))
        for change in [dict(ok=True), dict(error="Board authentication required."),
                       dict(error="Unknown submission-service action."), dict(error=None),
                       dict(skills=[]), dict(contractorId="fixture"), dict(session="fixture")]:
            with self.assertRaises(ValueError):
                s.validate("gscsetup", {**denied, **change})

    def test_gsc_setup_never_logs_service_details(self):
        for message, reason in [("fixture is not defined", "missing service function"),
                                ("Unknown fixture action.", "route unavailable"),
                                ("fixture", "unrecognized rejection")]:
            with self.assertRaisesRegex(ValueError, reason) as result:
                s.validate("gscsetup", dict(ok=False,error=message))
            self.assertNotIn("fixture", str(result.exception))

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

    def test_research_feed_and_denials(self):
        p=dict(ok=True,version=1,revision=0,access=[["LAB01","LAB02"]],free=["LAB01"],projects=[])
        s.validate("researchfeed",p)
        for change in [dict(internal="fixture"),dict(access=[["LAB09"]]),
                       dict(projects=[dict(id="X01",days=56,state="Completed")])]:
            with self.assertRaises(ValueError):
                s.validate("researchfeed",{**p,**change})
        for action in ("wardenresearch","wardenresearchpreview","wardenresearchcommit"):
            denied=dict(ok=False,error="Warden authentication required.")
            s.validate(action,denied)
            for bad in [dict(ok=True),dict(error="Unknown action."),dict(desk={}),dict(ticket="fixture")]:
                with self.assertRaises(ValueError):
                    s.validate(action,{**denied,**bad})

if __name__=="__main__":unittest.main()
