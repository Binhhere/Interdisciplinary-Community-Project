"""Check durable birthday delivery, private audiences, and interactive card viewing on localhost."""
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recognition_workflow import route, sign_in
from verify_recruitment_e2e import Quiet


def role_page(context, base, employee):
    page = context.new_page()
    page.goto(base + "?demo=1", wait_until="domcontentloaded")
    sign_in(page, employee)
    return page


def history(page):
    page.reload(wait_until="domcontentloaded")
    route(page, "birthday")


def history_item(page, wish_id):
    return page.locator(f'#page [data-action="wish-detail"][data-id="{wish_id}"]')


def open_form(page, secret):
    if secret:
        page.locator('#page [data-action="birthday-secret"]:visible').first.click()
        page.locator('#birthday-secret-form [name="senderHidden"]').check()
        return "birthday-secret-form"
    page.locator('#page [data-action="birthday-wish"]:not(:disabled):visible').first.click()
    page.locator("#wish-recipient").select_option("ILD-002")
    return "birthday-form"


def submit(page, form):
    page.locator(f'#{form} button[type="submit"]:visible, button[form="{form}"][type="submit"]:visible').first.click()


def sent_id(page):
    expect(page.locator("#page")).to_have_attribute("data-route", "birthday", timeout=18000)
    return page.evaluate("()=>db.wishes[0].id")


def counts(page):
    return page.evaluate("()=>[db.wishes.length, db.notifications.length]")


def birthday_fixture(recipient):
    # The seeded secret celebrant is not in the login picker. Use a synthetic date
    # on a normal selectable account; keep its real demo roles and sign-in path.
    recipient.evaluate("""() => {
        const user = currentUser();
        user.birthday = ENV.businessDate.slice(-5);
        user.birthdayVisibility = user.settings.birthdayVisibility = 'secret';
        db.wishes.push({ id:'QA-OTHER-BIRTHDAY', sender:'ILD-004', recipient:'SECRET_SLOT',
            date:'2026-10-30', recipientSlot:'2026-10-30', message:'Other birthday fixture',
            secret:true, senderHidden:true });
        if (!persist()) throw new Error('Unable to set up birthday fixture');
    }""")


def verify_audience(sender, recipient, observer, secret_id):
    real_sender = sender.evaluate("()=>personName(state.userId)")
    history(recipient)
    history(observer)
    expect(history_item(observer, secret_id)).to_have_count(0)
    expect(history_item(recipient, "QA-OTHER-BIRTHDAY")).to_have_count(0)

    def anonymous(section):
        expect(section).to_contain_text("ẩn danh")
        avatar_labels = section.locator(".avatar").evaluate_all(
            "els=>els.flatMap(el=>[el.title,el.getAttribute('aria-label')])")
        assert real_sender not in avatar_labels, "Anonymous avatar exposes sender identity"

    row = history_item(recipient, secret_id)
    anonymous(row)
    row.click()
    expect(recipient.locator("#page")).to_have_attribute("data-route", "wish")
    anonymous(recipient.locator("#page"))
    recipient.reload(wait_until="domcontentloaded")
    anonymous(recipient.locator("#page"))


def desktop(sender, recipient, observer):
    # Earlier a second full-size wish claimed success but vanished on reload.
    delivered = []
    for secret in (False, False, True, True):
        form = open_form(sender, secret)
        sender.wait_for_function("""()=>document.querySelector('#ild-canva-iframe')
            ?.contentWindow?.canvasEditor?.canvas?.getObjects()?.length > 1""", timeout=18000)
        if secret:
            assert sender.locator("#ild-canva-iframe").evaluate(
                "el => new URL(el.src).searchParams.get('recipient')") == "Bạn đồng nghiệp bí mật"
        submit(sender, form)
        delivered.append(sent_id(sender))
        saved = sender.evaluate("""() => {
            const d=db.wishes[0].design;
            return [d.mode, d.dataUrl.length, Object.hasOwn(d,'canvasDataUrl')];
        }""")
        assert saved[0] == "canva" and 1000 < saved[1] <= 256 * 1024 and not saved[2], saved
        history(sender)
        history(recipient)
        for wish_id in delivered:
            expect(history_item(sender, wish_id)).to_be_visible()
            expect(history_item(recipient, wish_id)).to_be_visible()
    verify_audience(sender, recipient, observer, delivered[-1])
    history_item(sender, delivered[0]).click()
    image = sender.locator("#page .card-art-box img").first
    expect(image).to_be_visible()
    sender.wait_for_function("""()=>{const i=document.querySelector('#page .card-art-box img');
        return i?.complete && i.naturalWidth>100}""")
    route(sender, "birthday")
    for mode, asset in (("interactive_zodiac","zodiac_birthday.html"),
                        ("interactive_cartoon","cartoon_birthday.html")):
        form = open_form(sender, False)
        sender.locator('#birthday-form [name="gift"]').select_option("2")
        sender.locator(f'#page [data-action="switch-card-editor-mode"][data-mode="{mode}"]').click()
        expect(sender.locator("#wish-recipient")).to_have_value("ILD-002")
        expect(sender.locator('#birthday-form [name="gift"]')).to_have_value("2")
        submit(sender, form)
        wish_id = sent_id(sender)
        history(recipient)
        # The card art is independently interactive; click the caption to open its detail.
        history_item(recipient, wish_id).locator('.wall-note-recipient strong').click()
        expect(recipient.locator("#page")).to_have_attribute("data-route", "wish")
        frame = recipient.locator("#page .panel .card-art-box iframe")
        expect(frame).to_be_visible()
        assert asset in frame.get_attribute("src")
        expect(frame.content_frame.locator("body")).to_be_visible()
    print("PASS desktop: 4 Studio sends persist, decoded preview, anonymous recipient, both interactive cards delivered.", flush=True)


def mobile(sender, recipient, observer):
    for secret in (False, True):
        form = open_form(sender, secret)
        message = sender.locator("#secret-wish-msg" if secret else "#wish-quick-message")
        message.fill("Synthetic birthday wish for a colleague")
        before = counts(sender)
        # Fault-inject only the demo database write, after login, in this disposable context.
        sender.evaluate("""() => {
            const original = Storage.prototype.setItem;
            window.restoreTestStorage = () => { Storage.prototype.setItem = original; };
            Storage.prototype.setItem = function (key,value) {
                if (key === STORAGE.data) throw new DOMException('Test failure','QuotaExceededError');
                return original.call(this,key,value);
            };
        }""")
        try:
            submit(sender, form)
            expect(sender.locator(f"#{form} .form-error")).to_be_visible()
            assert counts(sender) == before, "Failed delivery left a wish or notification"
        finally:
            sender.evaluate("()=>window.restoreTestStorage()")
        submit(sender, form)
        wish_id = sent_id(sender)
        assert counts(sender)[0] == before[0] + 1, "Retry must create just one wish"
        history(sender)
        history(recipient)
        expect(history_item(recipient, wish_id)).to_be_visible()
        if secret:
            verify_audience(sender, recipient, observer, wish_id)
    form = open_form(sender, True)
    message_text = "Anonymous from the quick Studio fixture"
    sender.locator("#secret-wish-msg").fill(message_text)
    sender.locator('#birthday-secret-form [data-action="m-open-card-studio"]').click()
    expect(sender.locator('#birthday-secret-form [name="senderHidden"]')).to_be_checked()
    artist = sender.frame_locator("#ild-canva-iframe")
    expect(artist.locator("#inputMessage")).to_have_value(message_text)
    expect(artist.locator("#inputSender")).to_have_value("Đồng nghiệp iLD")
    expect(artist.locator("#inputSenderRole")).to_have_value("Đồng nghiệp iLD")
    expect(artist.locator("#cardSender")).to_have_text("Đồng nghiệp iLD")
    submit(sender, form)
    wish_id = sent_id(sender)
    verify_audience(sender, recipient, observer, wish_id)
    expect(recipient.locator("#page .message")).to_contain_text(message_text)

    print("PASS mobile: normal and secret storage failures roll back, retry once, recipient can reopen.", flush=True)


def main():
    with ExitStack() as resources:
        handler = partial(Quiet, directory=str(Path("apps/portal").resolve()))
        server = resources.enter_context(ThreadingHTTPServer(("127.0.0.1", 0), handler))
        Thread(target=server.serve_forever, daemon=True).start()
        resources.callback(server.shutdown)
        base = f"http://127.0.0.1:{server.server_port}/"
        with sync_playwright() as api:
            browser = api.chromium.launch(channel="chrome")
            for width, verify in [(1280,desktop), (390,mobile)]:
                context = browser.new_context(viewport={"width":width, "height":850}, has_touch=width<768,
                                              reduced_motion="reduce", service_workers="block")
                context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base)
                              and not r.request.url.startswith(base+"api/") else r.abort())
                try:
                    sender, recipient, observer = [role_page(context,base,uid)
                        for uid in ("ILD-001","ILD-002","ILD-003")]
                    birthday_fixture(recipient)
                    history(sender)
                    verify(sender, recipient, observer)
                finally:
                    context.close()
            browser.close()


if __name__ == "__main__":
    main()
