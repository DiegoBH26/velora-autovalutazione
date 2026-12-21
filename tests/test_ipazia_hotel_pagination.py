"""Regression for the five-review hotel-preview failure observed in Ipazia.
Exercises the actual production pagination helper with a fake public frontend.
No network or real guest data."""
import ast
import re
import unittest
from pathlib import Path
from urllib.parse import urlparse,urljoin

SOURCE=(Path(__file__).resolve().parents[1]/"browser_audit_pilot.py").read_text(encoding="utf-8")
GOOGLE=next(n for n in ast.parse(SOURCE).body if isinstance(n,ast.AsyncFunctionDef) and n.name=="google_reputation_observation")
HELPER=next(n for n in ast.walk(GOOGLE) if isinstance(n,ast.AsyncFunctionDef) and n.name=="advance_google_review_page")


class FakeItem:
    def __init__(self,label,href=None,visible=True,enabled=True):
        self.label=label
        self.href=href
        self.visible=visible
        self.enabled=enabled
        self.clicks=0

    async def evaluate(self,*a,**kw):
        return self.label

    async def is_visible(self,**kw):
        return self.visible

    async def is_enabled(self,**kw):
        return self.enabled

    async def get_attribute(self,name):
        return self.href if name=="href" else None

    async def click(self,**kw):
        self.clicks+=1


class FakeList:
    def __init__(self,items):
        self.items=items

    async def count(self):
        return len(self.items)

    def nth(self,i):
        return self.items[i]


class FakeFeed:
    def __init__(self,items):
        self.items=items

    async def count(self):
        return 1

    def locator(self,selector):
        return FakeList(self.items if selector=="button" else [])


class FakePage:
    url="https://www.google.com/maps/place/Example"

    def __init__(self,items):
        self.feed=FakeFeed(items)

    def locator(self,selector):
        return self.feed

    async def wait_for_timeout(self,ms):
        pass


class IpaziaHotelPaginationTests(unittest.IsolatedAsyncioTestCase):
    async def run_helper(self,items):
        page=FakePage(items)
        scope={"page":page,"re":re,"urlparse":urlparse,"urljoin":urljoin,
               "name":"Example","city":"Test","specialist_booking_name_matches":lambda *a:True}
        exec(compile(ast.Module(body=[HELPER],type_ignores=[]),"ipazia-pagination","exec"),scope)
        return await scope["advance_google_review_page"]()

    async def test_real_load_more_clicked_not_source_filter(self):
        source=FakeItem("Tutte le recensioni")
        next_page=FakeItem("Altre recensioni")
        self.assertEqual(await self.run_helper([source,next_page]),"Altre recensioni")
        self.assertEqual(source.clicks,0)
        self.assertEqual(next_page.clicks,1)

    async def test_numbered_italian_button_from_diagnostic(self):
        source=FakeItem("Tutte le recensioni")
        next_page=FakeItem("Vedi altre recensioni (248)")
        self.assertEqual(await self.run_helper([source,next_page]),"Vedi altre recensioni (248)")
        self.assertEqual(next_page.clicks,1)
        self.assertEqual(source.clicks,0)

    async def test_numbered_english_button(self):
        next_page=FakeItem("See more reviews (1,248)")
        self.assertEqual(await self.run_helper([next_page]),"See more reviews (1,248)")
        self.assertEqual(next_page.clicks,1)

    async def test_external_link_not_followed(self):
        other=FakeItem("Altre recensioni","https://www.tripadvisor.com/Hotel_Review")
        self.assertEqual(await self.run_helper([other]),"")
        self.assertEqual(other.clicks,0)

    async def test_disabled_or_hidden_pagination_not_clicked(self):
        disabled=FakeItem("Altre recensioni",enabled=False)
        hidden=FakeItem("Pagina successiva",visible=False)
        self.assertEqual(await self.run_helper([disabled,hidden]),"")
        self.assertEqual(disabled.clicks+hidden.clicks,0)

    def test_initial_full_list_rechecks_hotel_controls_and_rating(self):
        function=ast.get_source_segment(SOURCE,GOOGLE)
        initial=function.split("initial_feed=await locate_google_review_feed()",1)[1].split("scroll_diagnostics.append",1)[0]
        self.assertIn("await open_google_full_reviews()",initial)
        self.assertIn("await configure_hotel_review_panel()",initial)
        self.assertIn("await read_google_review_summary()",initial)

    def test_pagination_does_not_reset_source_or_sort_and_checks_new_texts(self):
        function=ast.get_source_segment(SOURCE,GOOGLE)
        block=function.split("selected=await advance_google_review_page()",1)[1].split("if (stagnant>=4",1)[0]
        self.assertNotIn("await configure_hotel_review_panel()",block)
        self.assertIn("before_keys=set(collected_reviews)",block)
        self.assertIn("await read_visible_google_reviews()",block)
        self.assertIn("pagination_no_progress>=2",block)
        self.assertIn("ipazia_dopo_vedi_altre.png",block)

    def test_explicit_bottom_pagination_and_source_separation(self):
        function=ast.get_source_segment(SOURCE,GOOGLE)
        self.assertIn('feed.get("total",0)-30',function)
        self.assertIn("await advance_google_review_page()",function)
        self.assertIn("externalPreview",function)
        self.assertIn("collected_reviews.clear()",function)
        self.assertIn("rating Google non confermato",function)


class FakeNativeSelect:
    def __init__(self, labels, selected):
        self.options=[{"label":label,"value":str(i)} for i,label in enumerate(labels)]
        self.selected=selected
        self.changes=0

    async def is_visible(self,**kw):
        return True

    async def evaluate(self,script):
        if "selectedOptions" in script:
            return self.options[int(self.selected)]["label"]
        return self.options

    async def input_value(self):
        return self.selected

    async def select_option(self,value,**kw):
        self.selected=value
        self.changes+=1


class IpaziaSourceFilterTests(unittest.IsolatedAsyncioTestCase):
    async def test_native_source_select_not_sort_and_verify_selected_value(self):
        helper=next(n for n in ast.walk(GOOGLE) if isinstance(n,ast.AsyncFunctionDef)
                    and n.name=="select_native_google_review_source")
        sort=FakeNativeSelect(["Più pertinenti","Più recenti"],"0")
        source=FakeNativeSelect(["Tutte le recensioni","Google","Booking.com","Tripadvisor"],"0")
        class Page:
            def locator(self,selector):
                return FakeList([sort,source])
            async def wait_for_timeout(self,ms):
                pass
        scope={"page":Page(),"re":re}
        exec(compile(ast.Module(body=[helper],type_ignores=[]),"source-filter","exec"),scope)
        self.assertTrue(await scope["select_native_google_review_source"]())
        self.assertEqual(source.selected,"1")
        self.assertEqual(sort.changes,0)
        self.assertTrue(await scope["select_native_google_review_source"]())
        self.assertEqual(source.changes,1)


if __name__=="__main__":
    unittest.main()
