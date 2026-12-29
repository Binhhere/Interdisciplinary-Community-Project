"""Exercise Crema feedback in built portal, with no live chatbot calls."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from verify_recruitment_e2e import Quiet, login


def check(page, width, lang, theme, motion, app_motion):
    login(page, 'engineer', initial=True)
    page.evaluate("""([lang,theme,appMotion]) => {
        Settings.data.lang = lang; applyLocale(lang);
        Settings.data.theme = theme; Settings.data.motion = appMotion; Settings.applyTheme();
        window.__qaReplies = [];
        window.__qaPayloads = [];
        const originalFetch = window.fetch.bind(window);
        window.fetch = (url, options) => {
            if (!String(url).endsWith('/api/crema/chat')) return originalFetch(url, options);
            window.__qaPayloads.push(options.body);
            return new Promise(resolve => window.__qaReplies.push((data, status) =>
                resolve(new Response(JSON.stringify(data), { status }))));
        };
        go('chatbot');
    }""", [lang, theme, app_motion])
    composer = page.locator('#crema-input')
    hero = page.locator('.crema-mascot--hero')
    header = page.locator('.crema-mascot--header')
    header_foam = header.locator('.crema-mascot-foam')
    last_reply = page.locator('.assistant-msg').last
    reply_avatar = last_reply.locator('.crema-mascot--author')
    offline_avatar = page.locator('.crema-turn-feedback.is-offline .crema-mascot--status')
    reduced = motion == 'reduce' or app_motion == 'reduce'
    expect(hero).to_be_visible()
    expect(page.get_by_role('heading', level=1, name='Crema', exact=True)).to_be_visible()
    expect(page.locator('.crema-hero-brand-stack')).to_have_text('Crema')
    assert page.locator('button[data-action="crema-suggestion"]').count() > 0
    expect(hero).to_have_attribute('data-crema-pose', 'idle')
    expect(header).to_have_count(0)
    expect(page.locator('.crema-inline-orbit-hero')).to_have_count(0)
    assert hero.locator('.crema-mascot-foam').evaluate('(node)=>getComputedStyle(node).animationName') == 'none'
    composer.fill('QA safety lookup')
    page.locator('#crema-form button[type=submit]').press('Enter')
    pending = page.get_by_role('status').filter(has_text='Waiting for an answer' if lang=='en' else 'Đang chờ trả lời')
    expect(pending).to_be_visible()
    expect(page.locator('#crema-form button[type=submit]')).to_be_disabled()
    expect(hero).to_have_count(0)
    expect(header).to_be_visible()
    expect(header).to_have_attribute('data-crema-pose','idle')
    assert header_foam.evaluate('(node)=>getComputedStyle(node).animationName') == 'none'
    waiting_avatar = pending.locator('.crema-mascot--status')
    waiting_foam = waiting_avatar.locator('.crema-mascot-foam')
    expect(waiting_avatar).to_be_visible()
    expect(waiting_avatar).to_have_attribute('data-crema-pose','received')
    expect(pending.locator('.crema-waiting-dots i')).to_have_count(3)
    expect(pending.locator('.crema-waiting-pill')).to_have_attribute('aria-hidden','true')
    expect(waiting_avatar).to_have_attribute('data-crema-motion','roll')
    css = waiting_foam.evaluate("(node)=>{const s=getComputedStyle(node);return [s.animationName,s.animationDuration,s.animationIterationCount]}")
    assert css[0] == ('none' if reduced else 'crema-thinking-roll'), css
    if not reduced:
        assert css[1:] == ['0.56s', '1'], css
        page.wait_for_function("document.querySelector('.crema-waiting-pill .crema-mascot-foam').getAnimations().length === 0")
        expect(pending).to_be_visible()
    # Full rerenders while waiting retain the chosen pose and never replay the motion.
    page.evaluate('renderPage(true)')
    expect(pending).to_be_visible()
    expect(waiting_avatar).to_have_attribute('data-crema-motion','roll')
    assert waiting_foam.evaluate('(node)=>getComputedStyle(node).animationName') == 'none'
    page.evaluate("window.__qaReplies.shift()({}, 503)")
    expect(page.locator('.crema-offline-label')).to_be_visible()
    retry = page.get_by_role('button', name='Retry' if lang=='en' else 'Thử lại', exact=True)
    expect(retry).to_be_visible()
    expect(offline_avatar).to_be_visible()
    expect(offline_avatar).to_have_attribute('data-crema-pose','error')
    expect(reply_avatar).to_have_attribute('data-crema-pose','error')
    assert offline_avatar.locator('.crema-mascot-foam').evaluate('(node)=>getComputedStyle(node).animationName') == 'none'
    assert retry.bounding_box()['height'] >= 44
    retry.press('Enter')
    expect(pending).to_be_visible()
    expect(waiting_avatar).to_have_attribute('data-crema-motion','bounce')
    assert waiting_foam.evaluate('(node)=>getComputedStyle(node).animationName') == ('none' if reduced else 'crema-thinking-bounce')
    page.evaluate("window.__qaReplies.shift()({}, 503)")
    expect(retry).to_be_visible()
    expect(page.locator('.crema-offline-label')).to_have_count(1)
    retry.click()
    expect(pending).to_be_visible()
    expect(waiting_avatar).to_have_attribute('data-crema-motion','peek')
    assert waiting_foam.evaluate('(node)=>getComputedStyle(node).animationName') == ('none' if reduced else 'crema-thinking-peek')
    page.evaluate("""window.__qaReplies.shift()({
        status:'ANSWERED', answer:'Local QA answer.',
        citations:[{doc_id:'qa-unlisted-source',display_label:'QA safety source',short_label:'QA safety source',
                    page_number:1,section_code:'1',verbatim_quote:'Exact QA source text.'}]
    }, 200)""")
    expect(page.get_by_text('Local QA answer.')).to_be_visible()
    expect(reply_avatar).to_have_attribute('data-crema-pose','answer')
    expect(header).to_have_attribute('data-crema-pose','idle')
    expect(page.locator('.crema-answer-arriving')).to_have_count(1)
    assert reply_avatar.locator('.crema-mascot-foam').evaluate('(node)=>getComputedStyle(node).animationName') == 'none'
    page.evaluate('renderPage(true)')
    expect(reply_avatar).to_have_attribute('data-crema-pose','answer')
    expect(page.locator('.crema-answer-arriving')).to_have_count(0)
    expect(retry).to_have_count(0)
    expect(page.locator('.user-msg')).to_have_count(1)
    live_trigger = last_reply.locator('.crema-citation-trigger')
    live_trigger.click()
    live_excerpt = last_reply.locator('.crema-citation-panel').filter(visible=True)
    expect(live_excerpt).to_contain_text('Exact QA source text.')
    expect(live_excerpt.locator('[data-action=download-document], [data-action=read-document]')).to_have_count(0)
    assert page.evaluate("new Set(window.__qaPayloads).size") == 1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    if width == 390:
        assert page.locator('#crema-form button[type=submit]').bounding_box()['height'] >= 44
    composer.fill('QA no policy')
    page.locator('#crema-form button[type=submit]').click()
    page.evaluate("window.__qaReplies.shift()({status:'OUT_OF_SCOPE',answer:'No match for this test.'},200)")
    expect(page.get_by_text('No match for this test.')).to_be_visible()
    expect(reply_avatar).to_have_attribute('data-crema-pose','idle')
    expect(page.locator('.crema-answer-arriving')).to_have_count(0)
    composer.fill('QA missing citation')
    page.locator('#crema-form button[type=submit]').click()
    page.evaluate("window.__qaReplies.shift()({status:'ANSWERED',answer:'No citation for this test.',citations:[]},200)")
    expect(page.get_by_text('No citation for this test.')).to_be_visible()
    expect(page.get_by_text('No Source Cited' if lang=='en' else 'Không có nguồn trích dẫn', exact=True)).to_be_visible()
    expect(reply_avatar).to_have_attribute('data-crema-pose','idle')
    expect(page.locator('.crema-answer-arriving')).to_have_count(0)
    composer.fill('QA allowed routing to HR')
    page.locator('#crema-form button[type=submit]').click()
    page.evaluate("window.__qaReplies.shift()({status:'NEEDS_HR_TICKET',answer:'Talk to HR about this test.'},200)")
    expect(page.get_by_text('Talk to HR about this test.')).to_be_visible()
    expect(reply_avatar).to_have_attribute('data-crema-pose','idle')
    expect(page.locator('.crema-answer-arriving')).to_have_count(0)
    composer.fill('QA throttled')
    page.locator('#crema-form button[type=submit]').click()
    page.evaluate("window.__qaReplies.shift()({detail:'QA rate limit'},429)")
    expect(page.get_by_text('QA rate limit')).to_be_visible()
    expect(reply_avatar).to_have_attribute('data-crema-pose','error')
    expect(retry).to_have_count(0)
    expect(header).to_have_attribute('data-crema-pose','idle')
    expect(page.locator('.crema-avatar-tiny, .crema-turn-mark')).to_have_count(0)
    ids = page.locator('.crema-mascot linearGradient').evaluate_all('(nodes)=>nodes.map(node=>node.id)')
    assert len(ids) > 4 and len(set(ids)) == len(ids), ids

    # Verify exact seeded text and keep each disclosure in this chat.
    source = page.evaluate("""() => {
        const doc = activeDocuments(db).find(item => item.clauses?.length);
        const clause = doc.clauses[0];
        const conv = state.cremaActiveConvId;
        for (const label of ['QA first citation.', 'QA local citation.']) {
            saveCremaMessage(conv, 'assistant', label, {
                kind: 'answer', doc: doc.id, clause: clause.id
            });
        }
        renderPage(true);
        return {id:doc.id,text:clause.text||clause.body||''};
    }""")
    messages = page.locator('.assistant-msg')
    first_cite = messages.nth(messages.count()-2).locator('.crema-citation-trigger')
    citation = messages.last.locator('.crema-citation-trigger')
    opened = page.locator('.crema-citation-panel').filter(visible=True)
    start_url = page.url
    composer.fill('QA draft remains')
    citation.press('Enter')
    expect(citation).to_have_attribute('aria-expanded', 'true')
    expect(citation).to_be_focused()
    expect(opened).to_have_count(1)
    expect(opened.locator('.crema-citation-clause-text')).to_have_text(source['text'])
    expect(composer).to_have_value('QA draft remains')
    assert page.url==start_url
    first_cite.click()
    expect(citation).to_have_attribute('aria-expanded', 'false')
    expect(first_cite).to_have_attribute('aria-expanded', 'true')
    expect(opened).to_have_count(1)
    first_cite.click()
    expect(opened).to_have_count(0)
    citation.click()
    composer.fill('QA next question')
    expect(opened).to_have_count(1)
    page.locator('#crema-form button[type=submit]').click()
    expect(opened).to_have_count(0)
    page.evaluate("window.__qaReplies.shift()({status:'OUT_OF_SCOPE',answer:'QA acknowledged.'},200)")
    expect(page.get_by_text('QA acknowledged.')).to_be_visible()
    # The full-page reference still exists as a secondary route, with the original PDF action.
    citation = page.get_by_text('QA local citation.',exact=True).locator('xpath=ancestor::div[contains(@class, "assistant-msg")][1]').locator('.crema-citation-trigger')
    doc_id=source['id']
    citation.click()
    expect(opened.locator(f'[data-action=download-document][data-id="{doc_id}"]')).to_be_visible()
    opened.locator(f'[data-action=read-document][data-id="{doc_id}"]').click()
    page.wait_for_url(lambda url: url.endswith(f"#doc/{doc_id}"))
    expect(page.locator(f'#content-scroll [data-action=download-document][data-id="{doc_id}"]').filter(visible=True).first).to_be_visible()
    assert page.evaluate("!state.modal")


def check_admin_entry(browser, base):
    # The isolated fixture only serves GET. No document ingestion or external calls.
    page = browser.new_page(viewport={'width':1280,'height':900}, reduced_motion='reduce')
    hits = []
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    payloads = {
        '/api/crema/health': {'total_documents': 4, 'total_chunks': 10,
                             'generation_model': 'QA fixture', 'tau_cosine_reject': 0.69, 'documents': []},
        '/api/crema/backlog': {'items': [{'topic_key': 'qa-only', 'scrubbed_question': 'QA backlog only',
                                         'hit_count': 4, 'asked_date': '2026-10-15'}],
                               'k_anonymity_min_hits': 3},
    }
    def local_route(route):
        url = route.request.url
        path = '/' + url.removeprefix(base).split('?')[0]
        if url.startswith(base) and path in payloads and route.request.method == 'GET':
            hits.append(path)
            route.fulfill(json=payloads[path])
        elif url.startswith(base) and '/api/crema/' not in url:
            route.continue_()
        else:
            route.abort()
    try:
        page.route('**/*', local_route)
        page.goto(base+'index.html?demo=1', wait_until='domcontentloaded', timeout=20000)
        login(page, 'engineer', initial=True)
        page.evaluate("go('crema-admin')")
        page.wait_for_url(lambda url: url.endswith('#chatbot'))
        assert not hits, hits
        page.evaluate("finishLogout()")
        uid = page.evaluate("""() => [...document.querySelector('#login-username').options]
            .map(o=>o.value).find(id=>id && isCremaAdmin(person(id)))""")
        page.select_option('#login-username', uid)
        page.evaluate("document.querySelector('#login-form').requestSubmit()")
        page.wait_for_function("id=>state.userId===id", arg=uid)
        page.evaluate("go('chatbot')")
        page.locator('[data-action=open-crema-admin]').click()
        page.wait_for_url(lambda url: url.endswith('#crema-admin'))
        page.locator('#loadBacklogBtn').click()
        page.wait_for_function("!!state.cremaBackendBacklog?.items?.length")
        expect(page.get_by_text('QA backlog only', exact=True)).to_be_visible()
        assert set(hits) == set(payloads), hits
        assert not errors, errors
        print('Crema admin mock health/backlog and role guard: PASS', flush=True)
    finally:
        page.close()


def main():
    directory = str(Path('apps/portal').resolve())
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=directory)) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                browser = api.chromium.launch(channel='chrome')
                for width, lang, theme, motion, app_motion in [
                    (1280, 'vi', 'light', 'no-preference', 'auto'), (1024, 'en', 'dark', 'reduce', 'full'),
                    (768, 'vi', 'dark', 'no-preference', 'reduce'), (390, 'en', 'light', 'no-preference', 'auto'),
                ]:
                    page = browser.new_page(viewport={'width':width,'height':900}, has_touch=width<=768,
                                            reduced_motion=motion, color_scheme=theme)
                    page.set_default_timeout(3500)
                    errors = []
                    page.on('pageerror', lambda err: errors.append(str(err)))
                    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    page.goto(base+'index.html?demo=1', wait_until='domcontentloaded')
                    check(page, width, lang, theme, motion, app_motion)
                    assert not errors, errors
                    print(f'{width} {lang} {theme} OS={motion} app={app_motion}: PASS', flush=True)
                    page.close()
                check_admin_entry(browser, base)
                browser.close()
        finally:
            http.shutdown()


if __name__ == '__main__':
    main()
