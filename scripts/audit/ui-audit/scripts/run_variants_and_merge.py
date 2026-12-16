"""Fast second-pass: collect upgraded measure.js matrix (no redundant re-shots) + run all variants, Kanban/Card views, and interactive/perf checks -> audit/metrics.json"""
import json, os, time
from common import *
from audit_full import MEASURE, FIRST, MAIN_SCREENS, SEC_SCREENS, ALL_VPS, SEC_VPS, run_variants_and_interactions

def collect_metrics_fast():
    metrics = []
    with sync_playwright() as p:
        for vp in ALL_VPS:
            is_mob = vp not in ('1024x768',)
            b, ctx = new_ctx(p, vp, mobile=is_mob)
            pg = ctx.new_page()
            pg.goto(BASE); pg.wait_for_timeout(1000)
            metrics.append({**pg.evaluate(MEASURE, FIRST), 'routeKey': 'login', 'viewport': vp, 'user': 'anon'})
            pg.select_option('#login-username', 'ILD-003')
            pg.evaluate("()=>{const f=document.querySelector('#login-form'); f && authenticate(f)}")
            pg.wait_for_timeout(1300)
            for mod, scr, r, prm in MAIN_SCREENS:
                if r is None: continue
                pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(350)
                metrics.append({**pg.evaluate(MEASURE, FIRST), 'routeKey': r, 'viewport': vp, 'user': 'ILD-003'})
            if vp in SEC_VPS:
                for mod, scr, r, prm in SEC_SCREENS:
                    pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(350)
                    metrics.append({**pg.evaluate(MEASURE, FIRST), 'routeKey': r + ('/' + prm if prm else ''), 'viewport': vp, 'user': 'ILD-003'})
            b.close()
            print('metrics vp:', vp, len(metrics), flush=True)
    return metrics

def extra_checks(ex):
    with sync_playwright() as p:
        b, ctx = new_ctx(p, '390x844'); pg = ctx.new_page()
        login(pg, 'ILD-003'); pg.wait_for_timeout(400)
        # Job detail: Card view & Kanban view
        pg.evaluate("go('job-detail','0')"); pg.wait_for_timeout(450)
        for v in ['cards', 'kanban']:
            try:
                pg.locator(f'[data-action="set-recruit-view"][data-view="{v}"]').click(timeout=1500)
                pg.wait_for_timeout(400)
                shot(pg, f'recruitment_job-detail_{v}_390x844')
                ex[f'jobDetail_{v}_overflow'] = pg.evaluate("()=>({doc:document.documentElement.scrollWidth>document.documentElement.clientWidth, sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth})")
            except Exception as e:
                ex[f'jobDetail_{v}_err'] = str(e)[:80]

        # Recognition send-card dropdown & frosted reveal
        pg.evaluate("go('recognition')"); pg.wait_for_timeout(400)
        try:
            pg.locator('[data-action="toggle-send-card-menu"]').first.click(timeout=1500); pg.wait_for_timeout(300)
            shot(pg, 'recognition_send-menu_open_390x844')
        except Exception: pass

        # Horizontal swipe check on scrollable stage pills / tabs
        pg.evaluate("go('job-detail','0')"); pg.wait_for_timeout(400)
        ex['horizontalScrollStrips'] = pg.evaluate("""()=>{
          const out=[];
          for(const e of document.querySelectorAll('#page *')){
            if(e.scrollWidth > e.clientWidth + 4 && e.clientHeight > 0){
              out.push({el:e.tagName+'.'+String(e.className).split(' ').slice(0,2).join('.'), sw:e.scrollWidth, cw:e.clientWidth});
            }
          }
          return out.slice(0,12);
        }""")

        # Reduced motion check
        pg.emulate_media(reduced_motion='reduce')
        pg.evaluate("go('home')"); pg.wait_for_timeout(300)
        ex['reducedMotionMatch'] = pg.evaluate("()=>matchMedia('(prefers-reduced-motion: reduce)').matches")

        # Settings tabs screenshots
        pg.emulate_media(reduced_motion='no-preference')
        for tab in ['privacy-set', 'sound', 'rbac', 'demo-data']:
            pg.evaluate(f"go('settings','{tab}')"); pg.wait_for_timeout(350)
            shot(pg, f'settings_{tab}_default_390x844')

        # Crema active conversation screenshot (open existing conv)
        pg.evaluate("go('chatbot')"); pg.wait_for_timeout(400)
        try:
            pg.locator('[data-action="toggle-crema-sidebar"]').first.click(timeout=1500); pg.wait_for_timeout(300)
            pg.locator('.conv-row-btn').first.click(timeout=1500); pg.wait_for_timeout(450)
            shot(pg, 'crema_chat_active-conv_390x844')
            ex['cremaActiveConv'] = pg.evaluate(MEASURE, FIRST)
            # Check citation drawer toggle if citation exists
            cit = pg.locator('[data-action="toggle-citation"]').first
            if cit.count() > 0:
                cit.click(timeout=1500); pg.wait_for_timeout(300)
                shot(pg, 'crema_chat_citation-open_390x844')
        except Exception as e:
            ex['cremaConvErr'] = str(e)[:80]

        # Check all <select>, <input>, <textarea> attributes across key forms
        form_attrs = {}
        for r in ['ticket-new', 'ticket-lookup', 'application-new', 'news-compose', 'card-new', 'birthday-new', 'crema-admin', 'job-new']:
            pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(350)
            form_attrs[r] = pg.evaluate("""()=>{
              return [...document.querySelectorAll('#page input:not([type=hidden]),#page select,#page textarea')].map(e=>({
                tag:e.tagName, id:e.id||'', type:e.type||'', inputmode:e.getAttribute('inputmode'),
                autocomplete:e.getAttribute('autocomplete'), enterkeyhint:e.getAttribute('enterkeyhint'),
                fs:getComputedStyle(e).fontSize, h:Math.round(e.getBoundingClientRect().height)
              }));
            }""")
        ex['formInputAudit'] = form_attrs
        b.close()
    return ex

if __name__ == '__main__':
    m = collect_metrics_fast()
    ex = run_variants_and_interactions()
    ex = extra_checks(ex)
    out = {'matrix': m, 'variantsAndPerf': ex}
    json.dump(out, open(os.path.join(ROOT, 'metrics.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('SAVED metrics.json! matrix=', len(m))
