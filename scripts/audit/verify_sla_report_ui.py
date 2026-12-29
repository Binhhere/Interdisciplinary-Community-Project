"""Verify the SLA report, navigation, permissions and unchanged CSV on desktop/mobile."""
import csv
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recruitment_e2e import Quiet, fit_layout


def login(page, lang, theme, authorized=True):
    page.wait_for_selector('#login-form', state='attached')
    user = page.evaluate("""authorized=>[...document.querySelector('#login-username').options]
        .map(o=>o.value).find(id=>id && (authorized ? confidential(person(id)) :
          hasRole(person(id),'ENGINEER','EMPLOYEE_FACTORY')))""", authorized)
    assert user
    page.select_option('#login-username', user)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id=>state.userId===id", arg=user)
    page.evaluate("""([lang,theme])=>{ Settings.data.lang=lang; Settings.data.theme=theme;
        applyLocale(lang); Settings.applyTheme(); go('tickets'); }""", [lang, theme])


def contrast_checks(report):
    return report.evaluate("""el=>{
        const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
        const style=(node,key)=>getComputedStyle(node)[key];
        const rgb=color=>{
            context.clearRect(0,0,1,1); context.fillStyle=color; context.fillRect(0,0,1,1);
            return [...context.getImageData(0,0,1,1).data];
        };
        const background=node=>{
            for(let e=node;e;e=e.parentElement){
                let pixels=rgb(style(e,'backgroundColor'));
                if(pixels[3]===255)return pixels;
            }
            return [255,255,255,255];
        };
        const luminance=rgba=>rgba.slice(0,3).map(x=>x/255)
          .map(x=>x<=.04045? x/12.92 : ((x+.055)/1.055)**2.4)
          .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        const ratio=node=>{
            const [low,high]=[luminance(rgb(style(node,'color'))),luminance(background(node))].sort((a,b)=>a-b);
            return (high+.05)/(low+.05);
        };
        const headers=[...el.querySelectorAll('.sla-table thead th')];
        const identifiers=[...el.querySelectorAll('.sla-report-page .ticket-code, .sla-mobile-meta')];
        const badges=[...el.querySelectorAll('.sla-status-table tbody .badge')];
        return {
            header:Math.min(...headers.map(ratio)), labels:Math.min(...identifiers.map(ratio)),
            status:Math.min(...badges.map(ratio)),
            uniform:[...el.querySelectorAll('.sla-table tbody tr')].every(r=>
                background(r.cells[0]).toString()===background(r.cells[1]).toString()),
            tinted:headers.every(h=>background(h).toString()!==background(h.closest('table').tBodies[0].rows[0].cells[0]).toString())
        };
    }""")


def check(page, width, lang, theme, screenshots):
    login(page, lang, theme)
    page.locator('button[data-action=sla-report]').filter(visible=True).first.click()
    report = page.locator('#content-scroll .sla-report-page')
    expect(report).to_be_visible()
    assert page.url.endswith('#sla-report'), page.url
    expect(report.get_by_role('heading', level=1)).to_have_text('Báo cáo SLA & CSAT' if lang == 'vi' else 'SLA & CSAT Report')
    expected = page.evaluate("""() => {
        const u=currentUser(),m=reportMetrics(), all=visibleTickets(u), mobile=isMobileShell();
        const opened=all.filter(t=>t.status!=='done');
        const openOnTime=opened.filter(t=>!ticketSla(t).overdue).length;
        const early=m.percent===null? S.common.none : m.percent+'%';
        const closedAvg=m.average ? m.average+'/5' : S.common.none;
        const status=Object.keys(S.tickets.states).map(status=>{
            const subset=m.tickets.filter(t=>t.status===status);
            return [subset.filter(t=>!t.anonymous).length,subset.filter(t=>t.anonymous).length,subset.length].map(String)
        });
        const due=sortTickets(all).slice(0,mobile?12:10).map(t=>[t.id,t.code]);
        const es=sortTickets(all).filter(t=>ticketEscalationInfo(t)?.level>=2).map(t=>t.id);
        const codes=sortTickets(all).map(t=>t.code);
        return {values:[early,closedAvg,String(m.pending)],openOnTime,openCount:opened.length,status,es,due,mobile,
                csv:[early,m.average||S.common.none,String(m.responses),String(m.pending)],
                file:S.tickets.csvFile,codes};
    }""")
    vals = report.locator('.sla-measure-value').all_text_contents()
    assert vals == expected['values'], (vals, expected)
    label = report.locator('[data-sla-kpi="sla"] dt').inner_text()
    assert label == ('Phiếu đã đóng đúng hạn' if lang == 'vi' else 'Closed tickets on time'), label
    assert expected['openCount'] > 0, 'Expected seeded open tickets'
    open_stat = f"{expected['openOnTime']}/{expected['openCount']}"
    expect(report.locator('[data-sla-kpi="sla"] .sla-measure-note')).to_contain_text(open_stat)
    assert report.locator('.sla-status-table tbody tr').evaluate_all("rr=>rr.map(r=>[...r.querySelectorAll('td')].map(c=>c.textContent))") == expected['status']
    expect(report.locator('.sla-tally')).to_have_text(str(len(expected['es'])))
    assert report.locator('section[aria-labelledby="sla-escalation-heading"] button').evaluate_all("b=>b.map(x=>x.dataset.id)") == expected['es']
    deadline = report.locator('section[aria-labelledby=sla-deadline-heading]')
    rows = deadline.locator('button[data-action=open-ticket]')
    assert rows.evaluate_all("b=>b.map(x=>x.dataset.id)") == [t[0] for t in expected['due']]
    assert report.locator('.sla-status-table').bounding_box()['y'] < 360, 'Status table starts too far below the page header'
    issues = fit_layout(page, ['.sla-report-page', '.sla-report-page .sla-table',
                               '.sla-report-page .sla-measure', '.sla-report-page .sla-ticket-button'])
    assert not issues, issues
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    contrast = contrast_checks(report)
    assert contrast['uniform'] and contrast['tinted'], contrast
    assert min(contrast['header'],contrast['labels'],contrast['status']) >= 4.5, contrast
    for selector in ('.sla-back','.sla-export'):
        assert report.locator(selector).bounding_box()['height'] >= 44
    policy = report.locator('details.sla-policy')
    expect(policy.locator('dl')).to_be_hidden()
    policy.locator('summary').press('Enter')
    expect(policy.locator('dl > div')).to_have_count(3)
    expect(policy.locator('dl')).to_be_visible()
    policy.locator('summary').press('Enter')
    expect(policy.locator('dl')).to_be_hidden()

    if screenshots:
        report.locator('h1').scroll_into_view_if_needed()
        page.screenshot(path=str(Path(screenshots)/f'ild-sla-report-{width}-{theme}.png'), animations='disabled')

    with page.expect_download() as d:
        report.locator('button[data-action=export-sla]').click()
    download = d.value
    assert download.suggested_filename == expected['file']
    with download.path().open(encoding='utf-8-sig', newline='') as fh:
        parsed = list(csv.reader(fh))
    assert [parsed[i][1] for i in range(2,6)] == expected['csv'], (parsed[:7], expected)
    assert [line[0] for line in parsed[8:8+len(expected['codes'])]] == expected['codes']
    assert [row[1:] for row in parsed[-len(expected['status']):]] == expected['status']
    if rows.count():
        ticket_id=rows.first.get_attribute('data-id')
        rows.first.press('Enter')
        page.wait_for_url(lambda url: url.endswith(f'#ticket/{ticket_id}'))
        page.locator('#content-scroll [data-action=go-back]').filter(visible=True).first.click()
        expect(report).to_be_visible()
    report.locator('.sla-back').click()
    page.wait_for_url(lambda url: url.endswith('#tickets'))
    print(f'{width} {lang} {theme}: layout, label/value parity, status & deadlines, CSV, keyboard navigation PASS', flush=True)


def check_access(page):
    login(page,'vi','light',False)
    expect(page.locator('button[data-action=sla-report]')).to_have_count(0)
    page.evaluate("go('sla-report')")
    page.wait_for_url(lambda url: url.endswith('#tickets'))
    expect(page.locator('button[data-action=export-sla]')).to_have_count(0)
    expect(page.locator('.sla-report-page')).to_have_count(0)
    print('Unauthorized role cannot open the report or export it: PASS',flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base=os.environ.get('ILD_SLA_BASE',f'http://127.0.0.1:{http.server_port}/')
        screenshots=os.environ.get('ILD_SLA_SCREENSHOTS')
        try:
            with sync_playwright() as api:
                binary=os.environ.get('ILD_SLA_BROWSER')
                browser=api.chromium.launch(**({'executable_path':binary} if binary else {'channel':'chrome'}))
                cases=[(1280,'vi','light'),(1024,'en','dark'),(768,'vi','dark'),(390,'en','light'),(390,'vi','dark')]
                for width,lang,tone in cases:
                    page=browser.new_page(viewport={'width':width,'height':850}, has_touch=width<=768,
                                          accept_downloads=True,reduced_motion='reduce')
                    page.set_default_timeout(5500)
                    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    page.goto(base+'?demo=1',wait_until='domcontentloaded',timeout=20000)
                    check(page,width,lang,tone,screenshots)
                    page.close()
                page=browser.new_page()
                page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                page.goto(base+'?demo=1',wait_until='domcontentloaded',timeout=20000)
                check_access(page)
        finally:
            http.shutdown()
