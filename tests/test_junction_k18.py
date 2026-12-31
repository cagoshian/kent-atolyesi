"""The two stock-city K18 deadlocks under a fixed ten-minute load."""
from harness import browser_session
from parking_matrix import RUN


with browser_session('junction_k18') as h:
    h.p.set_default_timeout(180000)
    for mode, seed, count in [('aggressive', 102, 1199), ('normal', 117, 1209)]:
        # Reload to keep the two direction graphs and the driving modes isolated.
        h.p.reload()
        h.E('mode=>{doc.simulation={rules:[],...doc.simulation,driving:mode};sim.enter()}', mode)
        result = h.E(RUN, [mode, seed, 7200, 25, 18000, 6000])
        print(mode, seed, result['done'], result['maxStop']/10, result['pending'])
        assert not h.errors, h.errors
        assert result['done'] == result['total'] == count, result
        assert not result['pending'] and not result['active'] and not result['queued'], result
        assert not result['contacts'] and not result['violations'], result
