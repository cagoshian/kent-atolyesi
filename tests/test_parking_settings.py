"""The demand dialog persists the car parking quota, including zero."""
from harness import browser_session

with browser_session("parking_settings") as h:
    p = h.p
    h.E("()=>{loadDoc(parseDoc(clone(PARK_DEMO)));sim.enter()}")
    p.locator('[data-sim="city"]:visible').first.click()
    settings = p.locator('[data-sim="configureRegion"]:visible').first
    share = p.locator('#regionParkShare')
    apply = p.locator('[data-sim="applyRegion"]')
    settings.click()
    assert share.input_value() == "25"
    for invalid in ["-1", "101", "12.5", ""]:
        share.fill(invalid)
        apply.click()
        assert share.is_visible() and h.E('sim.district.cfg.parkShare') == 25
    for value in [0, 20, 100]:
        share.fill(str(value))
        apply.click()
        assert h.E('sim.district.cfg.parkShare') == value
        assert h.E('parseDoc(JSON.parse(JSON.stringify(doc))).simulation.region.parkShare') == value
        assert h.E('sim.district.cfg.walkPark') == 250
        settings.click()
        assert share.input_value() == str(value)
    assert not h.errors, h.errors
