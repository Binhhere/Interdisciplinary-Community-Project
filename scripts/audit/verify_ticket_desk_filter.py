"""Regression for desktop ticket filtering, stable layout, and existing state tones."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet

CASES = [(1414, 854, 'vi', 'light'), (1280, 680, 'en', 'dark'), (1024, 768, 'vi', 'dark')]
GEOMETRY = """() => {
    const out = {};
    for (const sel of ['#content-scroll', '.ticket-desk', '.ticket-desk-rail',
      '.ticket-desk-heading', '.ticket-desk-search', '#ticket-desk-stage-filter', '#ticket-desk-list']) {
      const el = document.querySelector(sel), r = el.getBoundingClientRect();
      out[sel] = [r.x, r.y, r.width, el.clientWidth];
    }
    out.scroll = [document.getElementById('content-scroll').scrollTop];
    return out;
}"""

def next_paint(page):
    page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')

def verify(page, w, h, lang, theme):
    login(page,'manager',lang,theme)
    page.evaluate("go('tickets')")
    page.wait_for_selector('.ticket-desk')
    page.evaluate("""() => Promise.race([
        Promise.allSettled(document.getAnimations().filter(a =>
          Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished)),
        new Promise(resolve => setTimeout(resolve, 700))
    ])""")
    details=page.locator('.ticket-desk-filters')
    select=page.locator('#ticket-desk-stage-filter')
    options=page.locator('.ticket-desk-options')
    expect(options).to_be_hidden()
    expect(select.locator('option[value=all]')).to_have_text('Mọi trạng thái' if lang == 'vi' else 'All statuses')
    a,b=select.bounding_box(),details.locator('summary').bounding_box()
    assert a['x'] + a['width'] <= b['x'] and abs(a['y']-b['y']) < 2,(a,b)
    row = page.locator('.ticket-desk-stage').bounding_box()
    assert abs(a['x']-row['x'])<1 and abs(b['x']+b['width']-row['x']-row['width'])<1,(a,b,row)
    details.locator('summary').click()
    expect(details).to_have_attribute('open','')
    expect(options).to_be_visible()
    a,b,c,d=[options.locator(sel).bounding_box() for sel in
             ('#ticket-type-filter','#ticket-priority-filter','#ticket-sort','.ticket-mine-check')]
    assert abs(a['y']-b['y'])<2 and c['y']>=a['y']+a['height'] and d['x']>c['x'], (a,b,c,d)
    assert all(abs(v-row['x'])<1 for v in [a['x'],c['x']])
    assert all(abs(v-row['x']-row['width'])<1 for v in [b['x']+b['width'],d['x']+d['width']])
    expect(select).to_have_accessible_name('Trạng thái' if lang == 'vi' else 'Status')
    all_rows=page.locator('#ticket-desk-list .ticket-desk-row')
    legend=all_rows.locator('.ticket-desk-status')
    rows=legend.evaluate_all("""els=>els.map(el=>[el.dataset.state, getComputedStyle(el.querySelector('i')).backgroundColor])""")
    colors=dict(rows)
    expected={'new':'--st-blue-fg','assigned':'--st-violet-fg','active':'--st-amber-fg','waiting':'--st-slate-fg','review':'--st-violet-fg','done':'--st-green-fg'}
    sampled=page.evaluate("""tokens=>{
      const el=document.querySelector('.ticket-desk'),probe=document.createElement('i');
      el.append(probe);
      const result={};
      for(const [state,token] of Object.entries(tokens)){
        probe.style.color='var('+token+')';
        result[state]=getComputedStyle(probe).color;
      }
      probe.remove();
      return result;
    }""",expected)
    for state,color in colors.items():
        if state in sampled: assert color==sampled[state], (state,color,sampled[state])
    assert len(colors)>=5,colors
    select.focus()
    next_paint(page)
    fixed=page.evaluate(GEOMETRY)
    n=all_rows.count()
    assert n>=5
    stages=['all','triage','active','waiting','closing','done','all']
    expect(select).to_have_count(1)
    assert select.locator('option').evaluate_all("opts=>opts.map(o=>o.value)")==stages[:-1]
    for stage in stages[1:]:
        select.focus()
        select.select_option(stage)
        expect(select).to_have_value(stage)
        expect(select).to_be_focused()
        expect(details).to_have_attribute('open','')
        next_paint(page)
        here=page.evaluate(GEOMETRY)
        assert all(abs(a-b)<.75 for key in fixed for a,b in zip(fixed[key],here[key])), (stage,fixed,here)
        if stage!='all':
            assert all_rows.count()<n, (stage,n,all_rows.count())
        if all_rows.count():
            expect(all_rows.first).to_have_attribute('aria-current','true')
            status = page.locator('.ticket-desk-detail .ticket-desk-status')
            assert status.inner_text()==all_rows.first.locator('.ticket-desk-status').inner_text()
    expect(all_rows).to_have_count(n)
    # No results and back still keep the rail and the choice usable.
    search = page.locator('#ticket-desk-search')
    search.fill('QA reference with no matches 87423')
    expect(all_rows).to_have_count(0)
    select.focus()
    select.select_option('waiting')
    expect(select).to_be_focused()
    expect(all_rows).to_have_count(0)
    expect(page.locator('.ticket-desk-detail .ticket-desk-title')).to_have_count(0)
    page.locator('.ticket-desk-empty-action').click()
    expect(select).to_have_value('all')
    expect(all_rows).to_have_count(n)
    sort=options.locator('#ticket-sort')
    alt=sort.locator('option').evaluate_all("opts=>opts.find(o=>o.value!=='sla').value")
    sort.select_option(alt)
    expect(details.locator('.ticket-desk-filter-caption .num')).to_contain_text('1')
    options.locator('#ticket-mine').check()
    expect(details.locator('.ticket-desk-filter-caption .num')).to_contain_text('2')
    details.locator('summary').click()
    expect(options).to_be_hidden()
    expect(details.locator('summary')).to_contain_text('2')
    print(f'{w}x{h} {lang}/{theme}: six options, stationary queue and scroll, focus, state dots PASS',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
        runner=Thread(target=http.serve_forever,daemon=True)
        runner.start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                exe=os.environ.get('ILD_TICKET_BROWSER')
                browser=api.chromium.launch(**({'executable_path':exe} if exe else {'channel':'chrome'}))
                for w,h,lang,theme in CASES:
                    with browser.new_context(viewport={'width':w,'height':h},color_scheme=theme) as ctx:
                        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                        page=ctx.new_page()
                        page.goto(base+'?demo=1',wait_until='domcontentloaded')
                        verify(page,w,h,lang,theme)
        finally:
            http.shutdown()
            runner.join()
