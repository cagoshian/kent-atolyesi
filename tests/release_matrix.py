"""Opt-in, reproducible release traffic sweep. Run after npm run build."""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from itertools import product
from queue import Empty, Queue

from audit_harness import install_audit
from harness import ROOT, browser_session
from parking_matrix import RUN

# map, seeds, demand/hour, parking percentages, arrival minutes, run limit
CASES = [
    ('Ada', (12, 102, 117, 239, 542), (3600, 7200), (25,), 10, 35),
    ('Mahalle', (1, 42, 221, 389), (3600, 7200), (0, 100), 10, 100),
    ('Otopark-Ornegi', (1, 5, 27, 421), (1200, 3600), (25, 100), 6, 45),
    ('Kapilar', (1, 33, 59, 467), (1200, 3600), (25, 100), 6, 75),
    ('Seferler', (7, 27, 58, 95, 310), (900, 2400), (25,), 6, 30),
    ('Seritler', (2, 23, 65, 99, 379), (1800, 3600), (25,), 6, 30),
    ('GenisGiris', (3, 18, 63, 97, 409), (1800, 3600), (25,), 6, 40),
    ('Aktarma', (8, 42, 307), (1200, 3000), (25,), 6, 30),
    ('Tabela', (9, 57, 503), (900, 2400), (25,), 6, 30),
]


def scenarios():
    for city, seeds, rates, shares, demand, limit in CASES:
        for mode, seed, rate, share in product(('normal', 'aggressive'), seeds, rates, shares):
            yield city, mode, seed, rate, share, demand, limit


def worker(queue):
    failed = 0
    with browser_session('release_matrix') as h:
        install_audit(h)
        current = None
        while True:
            try:
                city, mode, seed, rate, share, demand, limit = queue.get_nowait()
            except Empty:
                return failed
            row = dict(city=city, mode=mode, seed=seed, rate=rate, parkShare=share,
                       arrivalTicks=demand*600, limitMinutes=limit)
            try:
                if current != (city, mode):
                    if current is not None:
                        h.p.reload()
                    if city == 'Mahalle':
                        h.E('()=>loadDoc(sim.neighbourhoodDemo())')
                    elif city != 'Ada':
                        path = ROOT / 'assets/examples' / (city+'.json')
                        h.E('city=>loadDoc(parseDoc(city))', json.loads(path.read_text(encoding='utf-8')))
                    h.E('mode=>{doc.simulation={rules:[],...doc.simulation,driving:mode};sim.enter()}', mode)
                    current = city, mode
                # Rebuild per run. A cached route from another seed must not
                # affect a decision or hide a bug in the first route search.
                h.E('()=>{delete window.stressNet}')
                row.update(h.E(RUN, [mode, seed, rate, share, limit*600, demand*600]))
                if h.errors:
                    raise RuntimeError(h.errors)
                # Reproduces the 67:38 dispatch delay in RC2. Completing
                # eventually is insufficient if the queue regresses.
                if (city, mode, seed, rate, share, demand, limit) == ('Mahalle', 'normal', 1, 7200, 100, 10, 100):
                    library = next(t for t in row['departures']['sources'] if t['name'] == 'Kütüphane')
                    if row['total'] != 1201 or library['started'] != 102 or row['departures']['max'] >= 36000:
                        raise AssertionError('Mahalle demand changed or departure delay reached one hour')
                audit = row['audit']
                row['passed'] = bool(row['total'] and row['done'] == row['total']
                                     and not any(row[k] for k in ('queued', 'active', 'trains', 'contacts', 'violations'))
                                     and audit['checks'].get('finishes') == row['done']
                                     and not audit['failures'] and not audit['cycles'])
            except Exception as exc:
                row.update(passed=False, error=str(exc))
                h.errors.clear()
                current = ('reload', '')
            print(json.dumps(row, ensure_ascii=False), flush=True)
            failed += not row['passed']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--maps', nargs='+', choices=[case[0] for case in CASES])
    args = parser.parse_args()
    if args.jobs < 1:
        parser.error('--jobs must be positive')
    queue = Queue()
    for case in scenarios():
        if not args.maps or case[0] in args.maps:
            queue.put(case)
    total = queue.qsize()
    jobs = min(total, args.jobs)
    with ThreadPoolExecutor(jobs) as pool:
        failed = sum(pool.map(worker, [queue]*jobs))
    print(f'{total-failed}/{total} scenarios passed.', file=sys.stderr)
    sys.exit(int(failed > 0))
