"""Gera a transcrição do teste com o Orca: passos do roteiro, falas (SPEECH OUTPUT)
e avisos de região viva apresentados (LIVE REGION MANAGER). Uso: python3 transcript.py <pasta>"""
import datetime, json, re, sys
S = sys.argv[1]
ev = []
for m in json.load(open(f'{S}/orca-marks.json')):
    ev.append((datetime.datetime.fromtimestamp(m['t'] / 1000).strftime('%H:%M:%S.%f'), 'PASSO', m['label']))
for line in open(f'{S}/orca-debug.out', errors='replace'):
    m = re.match(r"(\d\d:\d\d:\d\d\.\d+) - SPEECH OUTPUT: '(.*?)'( ACSS| \{|$)", line)
    if m: ev.append((m.group(1), 'FALA', m.group(2)))
    m = re.match(r"(\d\d:\d\d:\d\d\.\d+) - LIVE REGION MANAGER: Message \(\{'content': \['(.*?)'\]", line)
    if m: ev.append((m.group(1), 'AVISO', m.group(2)))
for t, k, txt in sorted(ev):
    print({'PASSO': '\n▶ ', 'FALA': '    fala: ', 'AVISO': '    aviso (região viva): '}[k] + txt)
