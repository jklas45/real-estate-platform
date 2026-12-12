# axe-core scan of 8 interactive UI states (needs: pip install playwright; playwright install chromium).
# Usage: AXE_JS=path/to/axe.min.js python3 audit/axe_states.py http://localhost:8080 audit/reports
# Complements @axe-core/cli (run-audits.sh), which only scans pages as loaded.
import os, sys
from playwright.sync_api import sync_playwright
import json
AXE=open(os.environ.get('AXE_JS','node_modules/axe-core/axe.min.js')).read()
TAGS=['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']
import sys, os
B=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8080'
OUT=sys.argv[2] if len(sys.argv)>2 else 'audit/reports'
os.makedirs(OUT, exist_ok=True)
summary=[]
def run(pg,name):
    pg.add_script_tag(content=AXE)
    r=pg.evaluate("t=>axe.run(document,{runOnly:{type:'tag',values:t},resultTypes:['violations','incomplete']})",TAGS)
    json.dump(r,open(f'{OUT}/axe-{name}.json','w'),indent=1)
    v=[(x['id'],x['impact'],len(x['nodes'])) for x in r['violations']]
    inc=[(x['id'],len(x['nodes'])) for x in r['incomplete']]
    summary.append((name,len(r['passes']),v,inc)); 
with sync_playwright() as p:
    b=p.chromium.launch()
    def page(w=1280,h=900,fail_api=False):
        pg=b.new_context(viewport={'width':w,'height':h}, bypass_csp=True).new_page()
        if fail_api: pg.route('**/api/properties*', lambda r: r.fulfill(status=500, body='{"error":"x"}', content_type='application/json'))
        return pg
    pg=page(); pg.goto(B+'/'); pg.wait_for_selector('text=Showing all 3'); run(pg,'home')
    pg.click('button[aria-pressed]'); run(pg,'favorite-pressed')
    pg.check('#saved-only'); pg.wait_for_selector('text=saved list'); run(pg,'saved-only')
    pg=page(); pg.goto(B+'/?q=no-such-home'); pg.wait_for_selector('text=No homes found'); run(pg,'empty-state')
    pg=page(); pg.goto(B+'/?minPrice=900000&maxPrice=100'); pg.wait_for_selector('text=Fix the highlighted'); run(pg,'validation-error')
    pg=page(fail_api=True); pg.goto(B+'/'); pg.wait_for_selector('[role=alert]'); run(pg,'server-error')
    pg=page(375,812); pg.goto(B+'/'); pg.wait_for_selector('text=Showing all 3'); run(pg,'mobile-375')
    pg=page(); pg.goto(B+'/'); pg.wait_for_selector('text=Showing all 3'); pg.keyboard.press('Tab'); run(pg,'skip-link-focused')
    b.close()
for n,passes,v,inc in summary: print(f'{n:20} passes={passes:3} violations={v} incomplete={inc}')
