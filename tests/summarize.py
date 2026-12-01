import json, sys
d = json.load(open(sys.argv[1]))
def walk(s):
    for sp in s.get('specs', []):
        for t in sp['tests']:
            if not t['results']: continue
            r = t['results'][-1]
            ok = r['status'] == 'passed'
            msg = '' if ok else '\n     ' + ((r.get('error') or {}).get('message', '')).replace('\n', ' ')[:500]
            print(('PASS' if ok else 'FAIL'), sp['title'], msg)
    for c in s.get('suites', []): walk(c)
for s in d['suites']: walk(s)
print(d['stats'])
