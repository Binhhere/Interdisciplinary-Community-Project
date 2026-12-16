"""Click-through crawler: for each route, click each distinct data-action once, record effect (route change / modal / popover / drawer / toast)
and screenshot overlays. Output: audit/crawl_actions.json  + screenshots overlay_*"""
import json, re, sys
from common import *
from run_metrics import ROUTES

SKIP = {'logout', 'start-logout', 'export-sla', 'export-recognition-csv'}
DETECT = """()=>{
 const vis=e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>1&&r.height>1&&cs.display!=='none'&&cs.visibility!=='hidden'};
 const mr=document.querySelector('#modal-root');
 const fixed=[...document.querySelectorAll('body *')].filter(e=>{const cs=getComputedStyle(e);return cs.position==='fixed'&&vis(e)}).map(e=>(e.id?'#'+e.id:'')+'.'+(typeof e.className==='string'?e.className.trim().split(/\\s+/).slice(0,2).join('.'):'')+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height));
 const pop=[...document.querySelectorAll('[class*=popover],[class*=menu],[class*=dropdown],[class*=sheet],[class*=drawer]')].filter(e=>vis(e)&&!e.closest('#modal-root')).map(e=>(typeof e.className==='string'?e.className.trim().split(/\\s+/).slice(0,2).join('.'):'')).slice(0,6);
 return {hash:location.hash,modal:mr?mr.innerHTML.length:0,modalCls:mr&&mr.firstElementChild?mr.firstElementChild.className:'',modalText:mr?mr.textContent.trim().replace(/\\s+/g,' ').slice(0,80):'',fixed,pop,toasts:[...document.querySelectorAll('#toast-root > *')].map(t=>t.textContent.trim().slice(0,50))}
}"""

def main(user='ILD-003', vp='390x844'):
    results = []
    with sync_playwright() as p:
        b, ctx = new_ctx(p, vp); pg = ctx.new_page()
        login(pg, user); pg.wait_for_timeout(500)
        for r, prm in ROUTES:
            def reset():
                pg.evaluate("([r,p])=>{closeModal&&closeModal(true);go(r,p)}", [r, prm]); pg.wait_for_timeout(500)
            reset()
            acts = pg.evaluate("""()=>{const o={};for(const e of document.querySelectorAll('#page [data-action], #topnav [data-action], .tabbar [data-action]')){const a=e.dataset.action;const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;if(!o[a])o[a]={n:0,tag:e.tagName,text:(e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,30)};o[a].n++}return o}""")
            for a, info in acts.items():
                if a in SKIP: continue
                reset()
                base = pg.evaluate(DETECT)
                try:
                    el = pg.locator(f'#page [data-action="{a}"], #topnav [data-action="{a}"], .tabbar [data-action="{a}"]').first
                    el.scroll_into_view_if_needed(timeout=1500)
                    el.click(timeout=2000, no_wait_after=True); pg.wait_for_timeout(450)
                    after = pg.evaluate(DETECT)
                    eff = []
                    if after['hash'] != base['hash']: eff.append('route:' + after['hash'])
                    if after['modal'] and after['modal'] != base['modal']: eff.append('modal:' + str(after['modalCls']) + ' "' + after['modalText'] + '"')
                    newfixed = [f for f in after['fixed'] if f not in base['fixed']]
                    if newfixed: eff.append('fixed+:' + '; '.join(newfixed[:3]))
                    newpop = [x for x in after['pop'] if x not in base['pop']]
                    if newpop: eff.append('pop+:' + ','.join(newpop))
                    if after['toasts']: eff.append('toast:' + '|'.join(after['toasts']))
                    results.append({'route': r + ('/' + prm if prm else ''), 'action': a, 'n': info['n'], 'tag': info['tag'], 'text': info['text'], 'effect': eff})
                    if any(x.startswith(('modal', 'fixed+', 'pop+')) for x in eff):
                        safe = re.sub(r'[^a-z0-9-]', '', a.lower())
                        shot(pg, f'overlay_{r}_{safe}_open_{vp}')
                except Exception as e:
                    results.append({'route': r, 'action': a, 'error': str(e)[:100]})
            print('crawled', r, flush=True)
        b.close()
    json.dump(results, open(os.path.join(ROOT, 'crawl_actions.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
