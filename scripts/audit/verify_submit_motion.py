"""Visual confirmation only follows a successful ticket or CV submission."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from verify_portal_surfaces import login
from verify_recruitment_e2e import CV_BYTES, Quiet

TRACK = """() => {
  window.qaSendPhases=[];
  new MutationObserver(list=>list.forEach(record=>{
    const button=record.target;
    if(!button.matches('[data-send-state]'))return;
    if(record.oldValue) window.qaSendPhases.push(record.oldValue);
    window.qaSendPhases.push(button.dataset.sendState);
  })).observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,
    attributeFilter:['data-send-state']});
}"""
PDF = {'name':'qa-cv.pdf','mimeType':'application/pdf','buffer':CV_BYTES}


def submit(page, form_id, count_expr, target, reduced):
    form=page.locator('#'+form_id)
    button=page.locator(f'#{form_id} button[type=submit],button[form={form_id}][type=submit]').filter(visible=True).first
    expect(button).to_have_attribute('data-send-state','idle')
    before=page.evaluate(count_expr)
    page.evaluate("window.qaSendPhases=[]")
    if reduced:
        button.click()
    else:
        # Two submissions in the same event turn must not make duplicate records.
        form.evaluate("form=>{form.requestSubmit();form.requestSubmit()}")
        expect(button).to_have_attribute('data-send-state','success')
        expect(button.locator('[data-send-icon=check]')).to_be_attached()
    try:
        fragment = target.removeprefix("**/")
        if fragment.endswith("*"):
            page.wait_for_function("fragment => location.hash.startsWith(fragment)", arg=fragment[:-1])
        else:
            page.wait_for_function("fragment => location.hash === fragment", arg=fragment)
    except Exception:
        print('submit debug',form_id, reduced, page.url, page.evaluate(count_expr),
              page.evaluate("window.qaSendPhases"),
              page.locator('#'+form_id+' .form-error').all_text_contents(), page.locator('#toast-root').inner_text(), page.evaluate("()=>({token:state.ticketToken,last:db.tickets.at(-1)?.ticketType,anon:db.tickets.at(-1)?.anonymous,code:db.tickets.at(-1)?.code,view:canReadTicket(db.tickets.at(-1),currentUser(),state.ticketToken)})"), flush=True)
        raise
    page.wait_for_function("qaSendPhases.includes('success')")
    assert page.evaluate(count_expr)==before+1


def ticket(page, kind, reduced):
    page.evaluate("go('ticket-new')")
    form=page.locator('#ticket-form')
    expect(form).to_be_visible()
    form.locator(f'[data-type={kind}]').click()
    if kind=='request':
        then=page.evaluate('db.tickets.length')
        form.evaluate("form=>form.requestSubmit()")
        expect(form.locator('#ticket-title')).to_be_focused()
        for field in ('#ticket-title', '#ticket-body'):
            expect(form.locator(field)).to_have_attribute('aria-invalid', 'true')
        assert page.evaluate('db.tickets.length')==then
        assert not page.evaluate("qaSendPhases.includes('success')")
    form.locator('#ticket-title').fill('QA '+kind+' needs follow-up')
    form.locator('#ticket-body').fill('Synthetic form data for submission feedback verification.')
    if kind=='request' and not reduced:
        before=page.evaluate("()=>[db.tickets.length,db.notifications.length]")
        page.evaluate("""() => {
          const original=persist;
          try { persist=()=>false; document.querySelector('#ticket-form').requestSubmit(); }
          finally { persist=original; }
        }""")
        expect(form.locator('.form-error')).to_be_visible()
        expect(form.locator('#ticket-title')).to_have_value('QA request needs follow-up')
        assert page.evaluate("()=>[db.tickets.length,db.notifications.length]")==before
        assert not page.evaluate("qaSendPhases.includes('success')")
    submit(page,'ticket-form','db.tickets.length','**/#ticket/*',reduced)
    assert page.evaluate('db.tickets.at(-1).ticketType')==kind
    if kind=='report':
        assert page.evaluate("()=>db.tickets.at(-1).anonymous && db.tickets.at(-1).creator===null && state.ticketToken===db.tickets.at(-1).code")


def application(page, reduced):
    page.evaluate("state.recruitSubTab='jobs'; go('recruitment')")
    page.locator('[data-action=refer-job]').filter(visible=True).first.click()
    page.locator('#candidate-name').fill('QA Form Motion')
    page.locator('#candidate-phone').fill('0901116777')
    page.locator('#application-cv').set_input_files(PDF)
    page.locator('#application-form [name=consent]').check()
    submit(page,'application-form','db.applications.length','**/#recruitment',reduced)


def pool(page, reduced):
    page.evaluate("go('talent-pool-new')")
    page.locator('#tp-kind').select_option('referral')
    page.locator('#tp-name').fill('QA Pool Motion')
    page.locator('#tp-phone').fill('0901116888')
    page.locator('#tp-specialty').fill('Synthetic operations CV')
    page.locator('#talent-pool-cv').set_input_files(PDF)
    page.locator('#talent-pool-form [name=consent]').check()
    submit(page,'talent-pool-form','db.talentPool.length','**/#recruitment',reduced)


if __name__=='__main__':
    root=Path('apps/portal').resolve()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as http:
        thread=Thread(target=http.serve_forever,daemon=True)
        thread.start()
        try:
            base=f'http://127.0.0.1:{http.server_port}/'
            with sync_playwright() as api:
                browser=api.chromium.launch(channel='chrome')
                for width, theme, reduced in [(1280,'light',False),(390,'dark',True)]:
                    with browser.new_context(viewport={'width':width,'height':850},has_touch=width<768,
                                             reduced_motion='reduce' if reduced else 'no-preference') as context:
                        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
                        page=context.new_page()
                        page.set_default_timeout(6500)
                        errors=[]
                        page.on('pageerror',lambda err:errors.append(str(err)))
                        page.goto(base+'?demo=1',wait_until='domcontentloaded')
                        login(page,'engineer','vi' if width>768 else 'en',theme)
                        page.evaluate("motion=>{Settings.data.motion=motion;Settings.applyTheme()}",'reduce' if reduced else 'full')
                        page.evaluate(TRACK)
                        for kind in ('request','complaint','report'):
                            page.evaluate("window.qaSendPhases=[]")
                            ticket(page,kind,reduced)
                        application(page,reduced)
                        pool(page,reduced)
                        assert not errors,errors
                        print(width,theme,'reduced' if reduced else 'animated','request/complaint/report and both CV routes PASS',flush=True)
        finally:
            http.shutdown()
            thread.join()
