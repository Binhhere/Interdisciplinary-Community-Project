"""Luong A: quantitative DOM metrics across routes x viewports -> audit/metrics.json"""
import json, os, sys, time
from common import *

MEASURE = open(os.path.join(os.path.dirname(__file__), 'measure.js'), encoding='utf-8').read()
FIRST = ['[data-action="open-ticket"]', '.jobin-card', 'article.story', '.thank-card', '.wall-card', '.conv-row-btn',
         '.doc-card', '[data-action^="open-"]', '[data-action="read-document"]', '.panel', 'form .field', 'section', '.card']
ROUTES = [
    ('home', None), ('tickets', None), ('hr', None), ('recruitment', None), ('chatbot', None), ('news', None),
    ('recognition', None), ('birthday', None), ('more', None), ('settings', None), ('account', None), ('password', None),
    ('ticket-new', None), ('ticket-lookup', None), ('scan', None), ('sla-report', None), ('ticket', 'T1'),
    ('job-new', None), ('job-detail', 'J1'), ('application-new', None), ('application', 'A1'),
    ('news-compose', None), ('news-article', 'N1'), ('card-new', None), ('birthday-new', None),
    ('recognition-report', None), ('wish', 'W1'), ('library', None), ('doc', 'ATLD-QD-01'), ('crema-admin', None),
    ('provision-new', None), ('privacy', None), ('forgot', None), ('plant-telemetry', None), ('birthday-secret', None),
]

def run(vps, user='ILD-003', routes=ROUTES, tag=''):
    res = []
    with sync_playwright() as p:
        for vp in vps:
            b, ctx = new_ctx(p, vp); pg = ctx.new_page()
            login(pg, user); pg.wait_for_timeout(600)
            for r, prm in routes:
                try:
                    pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(700)
                    m = pg.evaluate(MEASURE, FIRST); m['routeKey'] = r + ('/' + prm if prm else ''); m['viewport'] = vp; m['user'] = user
                except Exception as e:
                    m = {'routeKey': r, 'viewport': vp, 'error': str(e)[:200]}
                res.append(m)
            b.close()
            print('done', vp, len(res), flush=True)
    return res

if __name__ == '__main__':
    vps = sys.argv[1].split(',') if len(sys.argv) > 1 else list(VIEWPORTS)
    user = sys.argv[2] if len(sys.argv) > 2 else 'ILD-003'
    out = os.path.join(ROOT, 'metrics_%s.json' % user)
    data = run(vps, user)
    json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('wrote', out)
