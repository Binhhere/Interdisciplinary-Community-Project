"""Verify Recruitment overview presentation and real controls against the local build."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet, fit_layout


def verify(page, width, lang, theme):
    login(page, 'manager', lang, theme)
    page.evaluate("go('recruitment')")
    page.wait_for_selector("#page .recruit-overview-manage")
    root = page.locator("#page")
    mobile = page.evaluate("isMobileShell()")
    job_selector = ".recruit-overview-position" if mobile else ".jobin-card"
    jobs = root.locator(job_selector)
    expected = page.evaluate("""()=>{
      const jobs=getJobs(),apps=visibleApplications();
      return {all:jobs.length, open:jobs.filter(j=>!isJobExpired(j)).length, probation:apps.filter(a=>canConfirmTrial(a)).length};
    }""")
    expect(jobs).to_have_count(expected['all'])
    first = jobs.first
    assert first.bounding_box()['width'] <= width
    if mobile:
        expect(root.locator(".recruit-overview-list-heading .num")).to_have_text(str(expected['all']))
        expect(first.locator(".recruit-overview-position-header strong")).not_to_be_empty()
        expect(first.locator(".recruit-overview-position-header .badge")).not_to_be_empty()
        expect(first.locator(".recruit-overview-position-stats strong")).to_have_count(2)
        post=root.locator("button[data-action=open-new-job]")
        expect(post).to_have_count(1)
        expect(post).not_to_have_class("m-fab")
        assert post.bounding_box()['height'] >= 44
        assert post.bounding_box()['y'] + post.bounding_box()['height'] <= first.bounding_box()['y']
        assert not root.locator(".m-topbar-title").evaluate("el=>el.scrollWidth > el.clientWidth + 1")
        for button in root.locator(".recruit-overview-status-filters button").all():
            assert button.bounding_box()['height'] >= 44
        assert root.locator("#recruit-search").bounding_box()['height'] >= 44
        expected_probation = min(expected['probation'], 3)
        expect(root.locator(".m-flat-list [data-action=open-application]")).to_have_count(expected_probation)
    else:
        expect(first.locator(".recruit-overview-criteria li")).to_have_count(3)
        expect(first.locator(".job-criteria-chip")).to_have_count(0)
        expect(first.locator(".jobin-mini-bars button")).to_have_count(6)
        expect(first.locator(".jobin-card-right button")).to_be_visible()
        fills = root.locator('.jobin-bar-col').evaluate_all("""bars=>bars.map(el=>({
            count:Number(el.querySelector('.jobin-bar-num').textContent),
            height:el.querySelector('.jobin-bar-fill').getBoundingClientRect().height,
            track:el.querySelector('.jobin-bar-track').getBoundingClientRect().height
        }))""")
        heights = {}
        for bar in fills:
            assert bar['height'] <= bar['track'] + .1, bar
            assert abs(heights.setdefault(bar['count'], bar['height']) - bar['height']) < .1, bar
    assert not fit_layout(page, ['.recruit-overview-manage',job_selector,'#recruit-search','#recruit-dept-filter'])

    search = root.locator("#recruit-search")
    open_button = root.locator('button[data-action=set-job-status-filter][data-status=open]')
    open_button.click()
    expect(jobs).to_have_count(expected['open'])
    search.fill('synthetic-no-match-123')
    expect(jobs).to_have_count(0)
    expect(search).to_be_focused()
    search.fill('')
    expect(jobs).to_have_count(expected['open'])
    dept = root.locator("#recruit-dept-filter")
    options = dept.locator("option").evaluate_all("options=>options.map(o=>o.value)")
    first_dept = page.evaluate("()=>getJobs().find(j=>!isJobExpired(j))?.department")
    assert first_dept in options
    dept.select_option(first_dept)
    expect(dept).to_have_value(first_dept)
    filtered_count = page.evaluate("dept=>getJobs().filter(j=>!isJobExpired(j)&&j.department===dept).length",first_dept)
    expect(jobs).to_have_count(filtered_count)
    if not mobile:
        # This also proves the pipeline remains a navigation control, not a decorative graphic.
        idx = first.get_attribute("data-index")
        first.locator(".jobin-mini-bars button").first.press("Enter")
        page.wait_for_url(lambda url:url.endswith(f'#job-detail/{idx}'))
        expect(root.locator("#recruit-search")).to_be_visible()
        assert page.evaluate("state.jobStageFilter==='received'")
    else:
        idx = first.get_attribute("data-index")
        first.tap()
        page.wait_for_url(lambda url:url.endswith(f'#job-detail/{idx}'))
    page.evaluate("go('recruitment')")
    root.locator('[data-action=set-recruit-subtab][data-tab=jobs]').click()
    active = root.locator(".recruit-overview-open-job").first
    expect(active.locator("h3")).to_be_visible()
    expect(active.locator(".recruit-overview-criteria")).to_be_visible()
    expect(active.locator("[data-action=apply-job]")).to_be_visible()
    expect(active.locator("[data-action=refer-job]")).to_be_visible()
    root.locator('[data-action=set-recruit-subtab][data-tab=pool]').click()
    if mobile:
        expect(root.locator('.pool-card').first).to_be_visible()
        assert not fit_layout(page, ['.pool-card', '.pool-card-facts'])
    else:
        table = root.locator('.pool-table')
        expect(table.get_by_role('columnheader')).to_have_count(6)
        expect(table.get_by_role('rowheader').first).not_to_be_empty()
        assert not fit_layout(page, ['.pool-table', '.pool-table-wrap'])
    print(f'{width} {lang}/{theme}: contrast hierarchy, actions, job filtering, KPI and pending visibility PASS',flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0), partial(Quiet,directory=str(Path("apps/portal").resolve()))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                binary=os.environ.get("ILD_RECRUIT_OVERVIEW_BROWSER")
                browser=api.chromium.launch(**({"executable_path":binary} if binary else {"channel":"chrome"}))
                for width,lang,theme in ((1280,'vi','light'),(1024,'en','dark'),(768,'vi','light'),(390,'vi','dark'),(320,'en','light')):
                    page=browser.new_page(viewport={'width':width,'height':850},has_touch=width<=768,
                                          color_scheme=theme,reduced_motion="reduce")
                    page.set_default_timeout(5500)
                    page.route("**/*",lambda req:req.continue_() if req.request.url.startswith(base) else req.abort())
                    page.goto(base+"?demo=1",wait_until="domcontentloaded",timeout=20000)
                    verify(page,width,lang,theme)
                    page.close()
        finally:
            http.shutdown()
