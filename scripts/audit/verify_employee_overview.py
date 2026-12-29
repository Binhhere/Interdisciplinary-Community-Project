"""Engineer/HR Overview: role priorities, preserved desktop tabs and a focused phone layout."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet, fit_layout

ROOT = '.dashboard-engineer.overview-topics'
TAB = 'input[name=overview-topic]'
TICKETS = '.overview-panel-0'
COMMUNITY = '.overview-community'
MOBILE = '#page > .m-page'
SIZES = [
    (1414,'vi','light'), (1280,'en','dark'), (1024,'vi','dark'),
    (768,'en','light'), (390,'vi','dark'), (320,'en','light'),
]


def verify(page, base, width, lang, theme):
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(base + '?demo=1', wait_until='domcontentloaded')
    login(page, 'engineer', lang, theme)
    if width==1414:
        page.evaluate("""() => {
          const u=currentUser(), sender=db.people.find(p=>p.id!==u.id&&p.department===u.department)||u;
          db.cards.unshift({...db.cards[0], id:'QA-PENDING-OVERVIEW', sender:sender.id,
            recipient:u.id, message:'QA pending card not visible', visibility:'public', status:'pending'});
        }""")
    page.evaluate("go('home')")
    expect(page.locator('.employee-overview')).to_have_count(0)
    mobile = page.evaluate("isMobileShell()")
    assert not page.evaluate("ALL_ROUTES.includes('plant-telemetry')")
    expect(page.locator('[data-route=plant-telemetry],[data-action=open-plant-telemetry]')).to_have_count(0)
    own = page.evaluate("()=>visibleTickets().filter(t=>t.creator===currentUser().id).map(t=>t.id)")

    if mobile:
        root = page.locator(MOBILE)
        expect(root).to_be_visible()
        expect(page.locator(ROOT)).to_have_count(0)
        expect(root.locator('.m-kpi-strip .m-kpi-btn')).to_have_count(3)
        expect(root.locator('#m-topbar [data-action=new-ticket]')).to_be_visible()
        expect(root).to_have_class('m-page m-engineer-home')
        sections=root.locator('.m-engineer-tickets, .m-engineer-crema, .m-engineer-news')
        order=sections.evaluate_all("els=>els.map(el=>el.getBoundingClientRect().top)")
        assert len(order)==3 and all(b>a for a,b in zip(order,order[1:])),order
        expect(root.locator('.m-engineer-tickets [data-route=tickets]')).to_be_visible()
        expect(root.locator('.m-engineer-news [data-route=news]')).to_be_visible()
        links = root.locator('.m-flat-list [data-action=open-ticket]')
        listed = links.evaluate_all("els=>els.map(el=>el.dataset.id)")
        assert listed and set(listed).issubset(own), listed
        assert not fit_layout(page,[MOBILE,'.m-kpi-strip','.m-flat-list'])
        if cap:=os.environ.get('ILD_OVERVIEW_CAPTURE'):
            dest=Path(cap)
            dest.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=str(dest/f'engineer-{width}-{lang}-{theme}-phone.jpg'),animations='disabled')
        links.first.click()
        page.wait_for_url(lambda url: url.endswith('#ticket/' + listed[0]))
    else:
        root = page.locator(ROOT)
        expect(root).to_be_visible()
        tabs = root.locator(TAB)
        expect(tabs).to_have_count(2)
        expect(tabs.nth(0)).to_be_checked()
        expect(root.locator('label[for=overview-topic-0]')).to_have_text(page.evaluate('S.tickets.my'))
        expect(root.locator('label[for=overview-topic-1]')).to_have_text(
            'Tin tức & Gắn kết' if lang=='vi' else 'News & engagement')
        panel = root.locator(TICKETS)
        expect(panel.locator('.ticket-status-chart')).to_be_visible()
        expect(panel.locator('.overview-chart-row')).to_have_count(6)
        expect(root.locator(f'{TICKETS} .overview-chart-total')).to_contain_text(str(len(own)))
        aside = root.locator('.overview-aside')
        expect(aside.locator('.shortcut-grid-tile')).to_have_count(5)
        if width>=1025:
            for density in ('comfortable','compact'):
                page.evaluate("density=>document.documentElement.dataset.density=density",density)
                assert abs(aside.bounding_box()['y']-panel.bounding_box()['y'])<=1, density
            page.evaluate("Settings.applyTheme()")
        else:
            assert aside.bounding_box()['y']>=panel.bounding_box()['y']+panel.bounding_box()['height']
        ids = panel.locator('[data-action=open-ticket]').evaluate_all("els=>els.map(el=>el.dataset.id)")
        assert ids == own[:3], (ids, own)
        assert not fit_layout(page,[ROOT,TICKETS,'.overview-aside'])
        if cap:=os.environ.get('ILD_OVERVIEW_CAPTURE'):
            dest=Path(cap)
            dest.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=str(dest/f'engineer-{width}-{lang}-{theme}-tickets.jpg'),animations='disabled')

        tabs.nth(0).focus()
        tabs.nth(0).press('ArrowRight')
        expect(tabs.nth(1)).to_be_checked()
        expect(panel).to_be_hidden()
        combined = root.locator(COMMUNITY)
        expect(combined).to_be_visible()
        if width>=1025:
            assert abs(aside.bounding_box()['y']-combined.bounding_box()['y'])<=1
        expect(combined.locator('.dashboard-widget')).to_have_count(3)
        # Appreciation needs a visible surface independent of the page texture.
        accents=combined.evaluate("""root=>['.overview-community-recognition','.overview-community-received']
          .map(sel=>root.querySelector(sel)).filter(Boolean).map(el=>[
            getComputedStyle(el).backgroundColor,getComputedStyle(el).borderTopWidth
          ])""")
        assert accents and all(bg not in ('rgba(0, 0, 0, 0)','transparent') and edge!='0px' for bg,edge in accents),accents
        assert len(accents)<2 or accents[0][0]!=accents[1][0],accents
        for route in ('news','recognition','birthday'):
            expect(combined.locator(f'[data-route={route}]')).to_be_visible()
        expect(aside).to_be_visible()
        eligible_news = page.evaluate("""()=>newsListForTab('active',currentUser())
            .filter(n=>!n.urgent&&!n.emergency).slice(0,2).map(n=>n.id)""")
        expect(combined).not_to_contain_text('QA pending card not visible')
        jar_count=page.evaluate("""()=>Math.min(40,db.cards.filter(c=>
          (c.status||'approved')==='approved'&&person(c.sender)?.department===currentUser().department).length)""")
        expect(combined.locator('.overview-community-jar strong')).to_contain_text(f'{jar_count} / 40')
        actual_news = combined.locator('[data-action=open-news]').evaluate_all("els=>els.map(el=>el.dataset.id)")
        assert actual_news == eligible_news, (actual_news,eligible_news)
        assert not fit_layout(page,[ROOT,COMMUNITY,'.overview-aside'])
        if cap:
            page.screenshot(path=str(dest/f'engineer-{width}-{lang}-{theme}-community.jpg'),animations='disabled')

        tabs.nth(1).press('ArrowLeft')
        expect(tabs.nth(0)).to_be_checked()
        expect(panel).to_be_visible()
        expect(combined).to_be_hidden()
        panel.locator('[data-action=open-ticket]').first.click()
        page.wait_for_url(lambda url: url.endswith('#ticket/' + ids[0]))
        page.evaluate("go('home')")
        expect(root).to_be_visible()
        root.locator('label[for=overview-topic-1]').click()
        expect(combined).to_be_visible()
        combined.locator('[data-route=news]').click()
        page.wait_for_url(lambda url: url.endswith('#news'))
        page.goto(base+'?demo=1#plant-telemetry',wait_until='domcontentloaded')
        expect(root).to_be_visible()
        expect(page.locator('.plant-telemetry-modal-body')).to_have_count(0)
        root.locator('label[for=overview-topic-1]').click()
        combined.locator('[data-route=recognition]').click()
        page.wait_for_url(lambda url: url.endswith('#recognition'))
        expect(page.locator('.wall-jar-progress')).to_have_attribute('value',str(jar_count))
    assert not errors, errors
    print(width,lang,theme,'grouped phone Overview, separate ticket/news links' if mobile else 'two desktop tabs, original tickets/shortcuts, links and keyboard', 'PASS', flush=True)


def check_manager(page,base):
    page.goto(base+'?demo=1',wait_until='domcontentloaded')
    login(page,'manager','vi','light')
    page.evaluate("go('home')")
    manager=page.locator('.dashboard-hr_manager.overview-topics')
    expect(manager).to_be_visible()
    expect(manager.locator(TAB)).to_have_count(2)
    expect(manager.locator(TICKETS)).to_be_visible()
    expect(manager.locator(COMMUNITY)).to_have_count(0)
    print('HR Manager retains original desktop Overview',flush=True)


def check_hr_priorities(page, base, role, mobile):
    page.goto(base+'?demo=1',wait_until='domcontentloaded')
    page.wait_for_selector('#login-form',state='attached')
    ident=page.evaluate("""role=>[...document.querySelector('#login-username').options]
      .map(o=>o.value).find(id=>id&&hasRole(person(id),role))""",role)
    page.select_option('#login-username',ident)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id=>state.userId===id",arg=ident)
    page.evaluate("""() => {
      Settings.data.theme=isMobileShell()?'dark':'light'; Settings.applyTheme();
      state.ticketSort='date-desc'; go('home');
    }""")
    expected=page.evaluate("()=>sortTickets(visibleTickets().filter(t=>t.status!=='done'),'sla').slice(0,5).map(t=>t.id)")
    if mobile:
        rows=page.locator(f'{MOBILE} .m-flat-list [data-action=open-ticket]')
    else:
        root=page.locator('.dashboard-'+role.lower())
        panel=root.locator(TICKETS)
        priority=panel.locator('.overview-priority')
        chart=panel.locator('.ticket-status-chart')
        expect(priority).to_be_visible()
        expect(chart).to_be_visible()
        pb, cb=priority.bounding_box(), chart.bounding_box()
        assert pb and cb and pb['x'] < cb['x'] and pb['width'] > cb['width'],(pb,cb)
        rows=priority.locator('[data-action=open-ticket]')
        if role=='HR_MANAGER':
            expect(panel.locator('.overview-confidential-title').first).to_have_css('white-space','normal')
        if cap:=os.environ.get('ILD_OVERVIEW_CAPTURE'):
            dest=Path(cap)
            dest.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=str(dest/f'{role.lower()}-desktop.jpg'),animations='disabled')
        root.locator('label[for=overview-topic-1]').click()
        expect(root.locator('.overview-panel-1 .recruitment-widget')).to_be_visible()
        root.locator('label[for=overview-topic-0]').click()
    assert rows.evaluate_all("els=>els.map(el=>el.dataset.id)") == expected
    pending=page.evaluate("ids=>visibleTickets().find(t=>ids.includes(t.id)&&t.pendingClosure)?.id",expected)
    if pending:
        row=rows.locator(f'xpath=self::*[@data-id="{pending}"]')
        expect(row.locator('.status-closing')).to_contain_text(page.evaluate('S.tickets.waitingRating'))
        expect(row.locator('.status-progress')).to_have_count(0)
    print(role,'phone' if mobile else 'desktop','SLA-led queue and review status PASS',flush=True)


def check_director(page, base, width, theme):
    page.goto(base+'?demo=1',wait_until='domcontentloaded')
    page.wait_for_selector('#login-form',state='attached')
    ident=page.evaluate("""()=>[...document.querySelector('#login-username').options]
      .map(o=>o.value).find(id=>id&&hasRole(person(id),'GENERAL_DIRECTOR'))""")
    page.select_option('#login-username',ident)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id=>state.userId===id",arg=ident)
    page.evaluate("""theme=>{Settings.data.theme=theme; Settings.applyTheme(); go('home')}""",theme)
    root=page.locator('.dashboard-general_director')
    expect(root.locator(TAB)).to_have_count(2)
    panel=root.locator(TICKETS)
    expect(panel.locator('.overview-approval-queue')).to_be_visible()
    expect(panel.locator('.overview-confidential-cases')).to_be_visible()
    expect(panel.locator('.ticket-status-chart')).to_be_visible()
    expect(panel.locator('.overview-leadership-metrics > div')).to_have_count(2)
    assert not fit_layout(page,['.dashboard-general_director',TICKETS,'.overview-leadership-metrics'])
    if cap:=os.environ.get('ILD_OVERVIEW_CAPTURE'):
        dest=Path(cap)
        dest.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=str(dest/f'director-{width}-{theme}.jpg'),animations='disabled')
    root.locator('label[for=overview-topic-1]').click()
    expect(panel).to_be_hidden()
    expect(root.locator('.overview-panel-1 [data-route=recruitment]')).to_be_visible()
    root.locator('label[for=overview-topic-0]').click()
    panel.locator('[data-action=home-primary]').click()
    page.wait_for_url(lambda url: url.endswith('#news'))
    page.wait_for_function("state.newsView==='pending'")
    page.evaluate("go('home')")
    panel.locator('[data-action=open-recognition-pending]').click()
    page.wait_for_url(lambda url: url.endswith('#recognition'))
    page.wait_for_function("state.recognitionTab==='pending'")
    print(width,theme,'Director combined tab, metrics, recruitment and both pending links PASS',flush=True)


def run(base):
    with sync_playwright() as api:
        exe=os.environ.get('ILD_OVERVIEW_BROWSER')
        browser=api.chromium.launch(**({'executable_path':exe} if exe else {'channel':'chrome'}))
        for width,lang,theme in SIZES:
            with browser.new_context(viewport={'width':width,'height':850},has_touch=width<768,reduced_motion='reduce') as ctx:
                ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                verify(ctx.new_page(),base,width,lang,theme)
        with browser.new_context(viewport={'width':1280,'height':850},reduced_motion='reduce') as ctx:
            ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
            check_manager(ctx.new_page(),base)
        for role in ('HR_HANDLER','HR_MANAGER'):
            for width in (1280,390):
                with browser.new_context(viewport={'width':width,'height':850},has_touch=width<768,reduced_motion='reduce') as ctx:
                    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                    check_hr_priorities(ctx.new_page(),base,role,width<768)
        for width, theme in ((1414,'light'),(1024,'dark')):
            with browser.new_context(viewport={'width':width,'height':850},reduced_motion='reduce') as ctx:
                ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                check_director(ctx.new_page(),base,width,theme)


if __name__=='__main__':
    if live_loopback:=os.environ.get('ILD_OVERVIEW_BASE_URL'):
        run(live_loopback.rstrip('/')+'/')
    else:
        with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
            thread=Thread(target=http.serve_forever,daemon=True);thread.start()
            try:
                run(f'http://127.0.0.1:{http.server_port}/')
            finally:
                http.shutdown();thread.join()
