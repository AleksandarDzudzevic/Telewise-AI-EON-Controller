"""Download one published private-use daily file per candidate station."""
import datetime as dt
import json, pathlib, subprocess, sys, time
from xml.etree import ElementTree as ET

day = dt.date.fromisoformat(sys.argv[1])
out = pathlib.Path('data',str(day))
out.mkdir(exist_ok=True,parents=True)
for name,key in json.load(open('sample.json')).items():
    if not key: continue
    target = out / (key+'.json')
    if target.exists(): continue
    url = f'https://tvprofil.net/xmltv/data/{key}/{day}_{key}_tvprofil.net.xml'
    try:
        raw = subprocess.check_output(['curl','-fsSL','--max-time','18',url])
        root = ET.fromstring(raw)
        rows = []
        for item in root.findall('programme'):
            if item.get('channel') != key: raise ValueError('wrong station')
            start = dt.datetime.strptime(item.get('start'),'%Y%m%d%H%M%S %z')
            rows.append([start.isoformat(),item.findtext('title')])
        if not rows: raise ValueError('no programs')
        target.write_text(json.dumps(rows,ensure_ascii=False))
        print(name,len(rows),flush=True)
    except Exception as exc: print(name,exc,flush=True)
    time.sleep(0.7)
