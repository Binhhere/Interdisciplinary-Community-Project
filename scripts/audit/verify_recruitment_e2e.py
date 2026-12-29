"""Test the built portal in isolated local Chromium sessions with demo accounts."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright

def demo_pdf():
    objects=[
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>',
    ]
    file=bytearray(b'%PDF-1.4\n')
    offsets=[]
    for number, obj in enumerate(objects,1):
        offsets.append(len(file))
        file.extend(f'{number} 0 obj\n'.encode()+obj+b'\nendobj\n')
    xref=len(file)
    file.extend(b'xref\n0 4\n0000000000 65535 f \n')
    for offset in offsets: file.extend(f'{offset:010} 00000 n \n'.encode())
    file.extend(f'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
    return bytes(file)
CV_BYTES=demo_pdf()

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
def click(page, selector):
    page.locator(selector).filter(visible=True).first.click()
def login(page, role, initial=False):
    if not initial:
        page.evaluate("finishLogout()")
    page.wait_for_selector('#login-form',state='attached')
    user=page.evaluate("""role => [...document.querySelector('#login-username').options].map(o=>o.value).find(id=>id && (role==='hr'?recruiter(person(id)):hasRole(person(id),'ENGINEER','EMPLOYEE_FACTORY')))""",role)
    assert user, role
    page.select_option('#login-username',user)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id => state.userId===id",arg=user)
    page.evaluate("go('recruitment')")
def fit_layout(page, selectors):
    return page.evaluate("""selectors=> {
        const issues=[];
        for (const s of selectors) for (const e of document.querySelectorAll(s)) {
          const r=e.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if(r.left < -1 || r.right > innerWidth+1) issues.push(s+' outside viewport');
          if(e.scrollWidth>e.clientWidth+2) issues.push(s+' clips horizontally');
        }
        return issues;
    }""",selectors)
def run(page, width, strict):
    page.set_default_timeout(4200)
    page_errors=[]
    page.on('pageerror',lambda e:page_errors.append(str(e)))
    login(page,'hr',True)
    title='QA - Automation engineer'
    click(page,'[data-action="open-new-job"]')
    page.locator('#new-job-title').fill(title)
    page.locator('#new-job-desc').fill('Test opening for the recruitment workflow. Plant automation and troubleshooting.')
    if strict:
        page.locator('#new-job-deadline').fill('31/02/2026')
        click(page,'#new-job-form button[type=submit],button[form=new-job-form][type=submit]')
        assert page.locator('#new-job-form .form-error').is_visible()
    page.locator('#new-job-deadline').fill('31/12/2026')
    assert not fit_layout(page,['#new-job-form input','#new-job-form select','#new-job-form textarea'])
    click(page,'#new-job-form button[type=submit],button[form=new-job-form][type=submit]')
    page.wait_for_function("title => getJobs()[0].title===title",arg=title)
    login(page,'engineer')
    assert page.locator('[data-action=open-new-job]').count()==0
    click(page,'[data-action=refer-job][data-index="0"]')
    page.fill('#candidate-name','QA Candidate from Referral')
    page.fill('#candidate-phone','0900000123')
    page.locator('#application-cv').set_input_files({'name':'qa-cv.pdf','mimeType':'application/pdf','buffer':CV_BYTES})
    page.locator('[name=consent]').check()
    assert not fit_layout(page,['#application-form .field','#application-form .file-zone'])
    click(page,'#application-form button[type=submit],button[form=application-form][type=submit]')
    try:
        page.wait_for_function("() => db.applications.some(a=>a.candidate==='QA Candidate from Referral')",timeout=3500)
    except Exception:
        print(width,'APPLICATION FAILED',page_errors,flush=True)
        if strict: raise
        return
    candidate=page.evaluate("() => db.applications.find(a=>a.candidate==='QA Candidate from Referral').id")
    assert page.evaluate("id=>db.applications.find(a=>a.id===id).cv.name",candidate)=='qa-cv.pdf'
    login(page,'hr')
    page.evaluate("id=>go('application',id)",candidate)
    page.wait_for_selector('#app-fit-score-form')
    if strict:
        assert page.locator('#fit-field').input_value()==''
        click(page,'#app-fit-score-form button[type=submit]')
        assert page.locator('#app-fit-score-form .form-error').is_visible()
        with page.expect_download() as downloaded:
            click(page,'.application-detail [data-action=download-cv]')
        assert downloaded.value.suggested_filename=='qa-cv.pdf'
        assert downloaded.value.path().read_bytes()==CV_BYTES
    for field,n in [('field','4'),('location','3'),('edu','5')]:
        page.locator('#fit-'+field).select_option(n)
    click(page,'#app-fit-score-form button[type=submit]')
    assert page.evaluate("id=>db.applications.find(a=>a.id===id).fitScore.education",candidate)==5

    for step in ['screening','interview','probation','hired']:
        selector='[data-action=confirm-trial]' if step=='hired' else f'[data-action=quick-advance-status][data-target={step}]'
        click(page,'.application-detail '+selector)
        page.wait_for_function("([id,step])=>db.applications.find(a=>a.id===id).status===step",arg=[candidate,step])
    editable=page.locator('#app-fit-score-form').count()
    issues=fit_layout(page,['.application-history-card','.fit-score-card','.fit-score-card select'])
    print(width,'COMPLETE','terminal editable:',editable,'layout:',issues,'errors:',page_errors,flush=True)
    assert page.locator('.application-history-entry').count()==5
    if strict:
        assert not editable and not issues and not page_errors
        assert '5/5' in page.locator('.fit-score-card').inner_text()
        assert not page.evaluate('id=>Boolean(db.applications.find(a=>a.id===id).interviewDate)',candidate)
        assert not page.evaluate('id=>Boolean(db.applications.find(a=>a.id===id).probationPeriod)',candidate)
        login(page,'engineer')
        assert not page.locator('.fit-score-card').count()
        click(page,'[data-action=apply-job][data-index="0"]')
        page.wait_for_selector('#application-form')
        click(page,'#application-form button[type=submit],button[form=application-form][type=submit]')
        page.wait_for_function("() => db.applications.some(a=>a.type==='internal'&&a.job===0)")
        internal=page.evaluate("() => db.applications.find(a=>a.type==='internal'&&a.job===0).id")
        login(page,'hr')
        page.evaluate("id=>go('application',id)",internal)
        for step in ['screening','interview','probation','hired']:
            selector='[data-action=confirm-trial]' if step=='hired' else f'[data-action=quick-advance-status][data-target={step}]'
            click(page,'.application-detail '+selector)
            page.wait_for_function("([id,step]) => db.applications.find(a=>a.id===id).status===step",arg=[internal,step])
        assert not page.locator('#app-fit-score-form').count()
        assert page.locator('.fit-score-card .badge.st-slate').is_visible()
        login(page,'engineer')
        click(page,'[data-action=refer-job][data-index="0"]')
        page.fill('#candidate-name','QA Rejected Candidate')
        page.fill('#candidate-phone','0900000567')
        page.locator('#application-cv').set_input_files({'name':'qa-cv.pdf','mimeType':'application/pdf','buffer':CV_BYTES})
        page.locator('[name=consent]').check()
        click(page,'#application-form button[type=submit],button[form=application-form][type=submit]')
        page.wait_for_function("() => db.applications.some(a=>a.candidate==='QA Rejected Candidate')")
        rejected=page.evaluate("() => db.applications.find(a=>a.candidate==='QA Rejected Candidate').id")
        login(page,'hr')
        page.evaluate("id=>go('application',id)",rejected)
        click(page,'.application-detail [data-action=toggle-recruit-inline][data-mode=reject]')
        page.fill('#recruit-reject-form textarea[name=reason]','Qualification requirement not met.')
        click(page,'#recruit-reject-form button[type=submit]')
        page.wait_for_function("id=>db.applications.find(a=>a.id===id).status==='rejected'",arg=rejected)
        assert not page.locator('#app-fit-score-form').count()
        assert page.locator('.fit-score-card .badge.st-slate').is_visible()
        print(width,'Internal hire and external rejection: PASS',flush=True)

def main():
    import sys
    strict=True
    modes=[int(x) for x in sys.argv[1:] if x.isdigit()] or [1280,390]
    directory=Path('apps/portal').resolve()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(directory))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}'
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(channel='chrome')
                for width in modes:
                    page=browser.new_page(viewport={'width':width,'height':900 if width>=768 else 844},has_touch=width<768,reduced_motion='reduce')
                    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
                    page.goto(base+'/index.html?demo=1',wait_until='domcontentloaded')
                    try: run(page,width,strict)
                    except Exception:
                        print(width,'ROUTE',page.url,'BODY',page.locator('body').inner_text()[-600:],flush=True)
                        raise
                    page.close()
                browser.close()
        finally:
            http.shutdown()
if __name__=='__main__': main()
