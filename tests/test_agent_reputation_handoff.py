"""Offline regression: Booking data reaches Ipazia in either completion order.
No network, no browser and no real reviews."""
import ast
import json
import tempfile
import threading
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SERVER=(ROOT/"local_audit_server.py").read_text(encoding="utf-8")
PILOT=(ROOT/"browser_audit_pilot.py").read_text(encoding="utf-8")
NETWORK=(ROOT/"velora_agent_network.py").read_text(encoding="utf-8")
APP=(ROOT/"src/App.tsx").read_text(encoding="utf-8")
REPORT=(ROOT/"src/frontend-consulting-report.ts").read_text(encoding="utf-8")


class ReputationHandoff(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root=Path(self.temp.name)
        self.events=[]
        self.output=lambda pid,agent: root/pid/agent/"result.json"
        def publish(pid,agent,kind,details):
            self.events.append((pid,agent,kind,details))
        node=next(n for n in ast.parse(SERVER).body if isinstance(n,ast.FunctionDef)
                  and n.name=="integrate_booking_reputation")
        scope={"json":json,"REPUTATION_HANDOFF_LOCK":threading.Lock(),
               "agent_output":self.output,"agent_mailbox_publish":publish}
        exec(compile(ast.Module(body=[node],type_ignores=[]),"handoff-test","exec"),scope)
        self.integrate=scope["integrate_booking_reputation"]

    def save(self,agent,data):
        path=self.output("sample",agent)
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(json.dumps(data),encoding="utf-8")

    def booking(self):
        return {"propertyId":"sample","propertyName":"Hotel Example","completedAt":"run1",
                "bookingReputation":{"status":"sampled","rating":9.2,"ratingScale":10,
                "reviewCount":120,"sampleSize":50,"strengths":[{"theme":"Pulizia","count":8,"examples":["Camere pulite"]}],
                "weaknesses":[{"theme":"Rumore","count":3,"examples":["Rumore di notte"]}]},
                "observations":[{"quotes":[{"total":300}]}]}

    def google(self):
        return {"propertyId":"sample","propertyName":"Hotel Example",
                "reputation":{"status":"sampled","rating":4.5,"sampleSize":20}}

    def test_ipazia_finishes_first(self):
        self.save("reviews",self.google())
        self.save("booking",self.booking())
        self.integrate("sample","booking")
        result=json.loads(self.output("sample","reviews").read_text())
        self.assertEqual(result["bookingReputation"]["sampleSize"],50)
        self.assertEqual(result["reputation"]["sampleSize"],20)
        self.assertEqual(json.loads(self.output("sample","booking").read_text()),self.booking())
        self.assertTrue(any(x[2]=="reputation_integrated" for x in self.events))
        self.assertTrue(any("Camere pulite" in x[3].get("message","") for x in self.events))
        count=len(self.events)
        self.integrate("sample","reviews")
        self.assertEqual(len(self.events),count)

    def test_minerva_finishes_first(self):
        self.save("booking",self.booking())
        self.integrate("sample","booking")
        self.assertFalse(self.output("sample","reviews").exists())
        self.save("reviews",self.google())
        self.integrate("sample","reviews")
        self.assertIn("bookingReputation",json.loads(self.output("sample","reviews").read_text()))

    def test_wrong_property_name_rejected(self):
        self.save("booking",self.booking())
        self.save("reviews",{**self.google(),"propertyName":"Different Hotel"})
        self.integrate("sample","booking")
        self.assertNotIn("bookingReputation",json.loads(self.output("sample","reviews").read_text()))

    def test_wiring_and_syntax(self):
        ast.parse(PILOT)
        ast.parse(NETWORK)
        self.assertIn('booking_reputation_observation(context,profile,data,robots)',PILOT)
        self.assertIn('awaiting_minerva',NETWORK)
        self.assertIn('bookingReputation:agentId==="booking"',APP)
        self.assertIn('Reputazione online e qualità fotografica',APP)
        self.assertIn('bookingReputation?:ReviewSample',REPORT)


if __name__=="__main__":
    unittest.main()
