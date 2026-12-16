"""Run remaining 360x640 variants (dark, font150, font200), Crema active conv/offline, Engineer tabs/frosted, and Luong C behavioral/fuzz checks."""
import json, os, time
from common import *

def login_safe(pg, user='ILD-003'):
    pg.goto(BASE); pg.wait_for_timeout(900)
    if pg.locator('#login-username').count() > 0 and pg.locator('#login-username').is_visible():
        pg.select_option('#login-username', user)
        pg.evaluate("()=>{const f=document.querySelector('#login-form'); f && authenticate(f)}")
        pg.wait_for_timeout(1300)
    else:
        pg.evaluate("(u)=>{ if(typeof switchDemo==='function' && currentUser()?.id!==u) switchDemo(u); }", user)
        pg.wait_for_timeout(700)

def main():
    luong_c = {}
    with sync_playwright() as p:
        # Part 1: 360x640 variants (Dark, Font 150%, Font 200%, CPU 4x)
        b, ctx = new_ctx(p, '360x640'); pg = ctx.new_page()
        login_safe(pg, 'ILD-003')

        pg.evaluate("()=>{ Settings.set('theme','dark'); Settings.applyTheme(); }"); pg.wait_for_timeout(300)
        for mod, r in [('home','home'), ('tickets','tickets'), ('crema','chatbot'), ('recognition','recognition')]:
            pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(400)
            shot(pg, f'{mod}_{r}_dark_360x640')
        pg.evaluate("()=>{ Settings.set('theme','light'); Settings.applyTheme(); }")

        for pct, sz in [('150','24px'), ('200','32px')]:
            pg.evaluate(f"()=>{{ document.documentElement.style.fontSize='{sz}'; go('home'); }}"); pg.wait_for_timeout(400)
            shot(pg, f'home_dashboard_font{pct}_360x640')
            pg.evaluate("go('tickets')"); pg.wait_for_timeout(400)
            shot(pg, f'tickets_list_font{pct}_360x640')
        pg.evaluate("()=>{ document.documentElement.style.fontSize=''; }")

        # CPU 4x at 360x640
        cdp = ctx.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        perf360 = {}
        for r in ['home', 'tickets', 'recruitment', 'recognition', 'chatbot']:
            t0 = time.perf_counter(); pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(100)
            perf360[r] = round((time.perf_counter() - t0) * 1000, 1)
        luong_c['cpu4x_360_navMs'] = perf360
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        b.close()

        # Part 2: 390x844 Crema active conv, offline fallback, Engineer tabs & frosted card, and Luong C behavioral checks
        b, ctx = new_ctx(p, '390x844'); pg = ctx.new_page()
        login_safe(pg, 'ILD-003')

        # Crema active conv + citation drawer + offline fallback
        pg.evaluate("go('chatbot')"); pg.wait_for_timeout(400)
        try:
            pg.locator('[data-action="toggle-crema-sidebar"]').first.click(timeout=1500); pg.wait_for_timeout(350)
            pg.locator('.conv-row-btn').first.click(timeout=1500); pg.wait_for_timeout(450)
            shot(pg, 'crema_chat_active-conv_390x844')
            cit = pg.locator('[data-action="toggle-citation"], .citation-chip, .crema-cite-chip').first
            if cit.count() > 0:
                cit.click(timeout=1500); pg.wait_for_timeout(300)
                shot(pg, 'crema_chat_citation-open_390x844')
        except Exception as e:
            luong_c['cremaConvErr'] = str(e)[:100]

        ctx.set_offline(True)
        try:
            pg.evaluate("go('chatbot')"); pg.wait_for_timeout(300)
            pg.fill('#crema-input', 'Quy định PPE tại xưởng?')
            pg.locator('#crema-form button[type="submit"]').click(timeout=1500)
            pg.wait_for_timeout(2000)
            shot(pg, 'crema_chat_offline-fallback_390x844')
            luong_c['cremaOfflineWorked'] = pg.evaluate("()=>document.querySelectorAll('.crema-msg, .chat-msg').length")
        except Exception as e:
            luong_c['cremaOfflineErr'] = str(e)[:100]
        ctx.set_offline(False)

        # Luong C: 1-hand flow & Back state preservation & deep-link reload
        pg.evaluate("go('tickets')"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{ state.ticketFilter='active'; renderPage(); $('#content-scroll').scrollTop = 420; }")
        pg.wait_for_timeout(200)
        pg.locator('[data-action="open-ticket"]').first.click(timeout=1500); pg.wait_for_timeout(400)
        pg.go_back(); pg.wait_for_timeout(450)
        luong_c['backPreservesFilterAndScroll'] = pg.evaluate("()=>({ hash: location.hash, ticketFilter: state.ticketFilter, scrollTop: $('#content-scroll')?.scrollTop })")

        # Deep-link reload test
        pg.evaluate("go('ticket', 'T1')"); pg.wait_for_timeout(300)
        pg.reload(); pg.wait_for_timeout(1200)
        luong_c['deepLinkAfterReload'] = pg.evaluate("()=>({ hash: location.hash, user: !!currentUser(), route: state?.route, loginVisible: !!document.querySelector('#login-form') })")

        # Re-login if reload logged out (sessionStorage vs localStorage)
        login_safe(pg, 'ILD-003')

        # Luong C: Double-tap rapid click on send/react or modal close
        pg.evaluate("go('recognition')"); pg.wait_for_timeout(400)
        before_hearts = pg.locator('[data-action="react-card"]').first.inner_text()
        pg.locator('[data-action="react-card"]').first.dblclick()
        pg.wait_for_timeout(200)
        after_hearts = pg.locator('[data-action="react-card"]').first.inner_text()
        luong_c['doubleTapReact'] = {'before': before_hearts.strip(), 'after': after_hearts.strip()}

        # Luong C: Test stacked overlays (popover + modal)
        pg.evaluate("go('recognition')"); pg.wait_for_timeout(300)
        pg.locator('[data-action="toggle-send-card-menu"]').first.click(timeout=1500); pg.wait_for_timeout(200)
        pg.evaluate("openSearch()"); pg.wait_for_timeout(300)
        luong_c['stackedOverlays'] = pg.evaluate("()=>({ sendMenuOpen: !!document.querySelector('.action-dropdown-menu'), modalOpen: !!document.querySelector('#modal-root .modal') })")
        pg.evaluate("closeModal && closeModal(true)")

        # Luong C: Check Engineer (ILD-001) Home tabs & frosted card
        pg.evaluate("localStorage.clear(); sessionStorage.clear();")
        login_safe(pg, 'ILD-001')
        tabs = pg.evaluate("()=>[...document.querySelectorAll('#page button, #page [role=tab]')].map(e=>({t:e.textContent.trim(), a:e.dataset.action, d:e.dataset}))")
        luong_c['engineerHomeButtons'] = [x for x in tabs if 'Tin' in x['t'] or 'Gắn' in x['t'] or 'Phiếu' in x['t']][:6]
        for btn_txt, tag in [('Tin nội bộ', 'news'), ('Gắn kết', 'social')]:
            try:
                pg.locator('#page button', has_text=btn_txt).first.click(timeout=1500); pg.wait_for_timeout(350)
                shot(pg, f'home_engineer_tab-{tag}_390x844')
            except Exception as e:
                luong_c[f'engTab_{tag}_err'] = str(e)[:80]

        pg.evaluate("go('recognition')"); pg.wait_for_timeout(350)
        pg.locator('#wall-tab-mine').click(timeout=1500); pg.wait_for_timeout(350)
        shot(pg, 'recognition_engineer_mine-frosted_390x844')

        # Luong C: Check subpage back header consistency across all subpages
        pg.evaluate("localStorage.clear(); sessionStorage.clear();")
        login_safe(pg, 'ILD-003')
        back_patterns = {}
        for r, prm in [('ticket','T1'),('ticket-new',None),('ticket-lookup',None),('scan',None),('sla-report',None),('job-new',None),('job-detail','0'),('application-new',None),('application','A1'),('news-compose',None),('news-article','N1'),('card-new',None),('birthday',None),('recognition-report',None),('library',None),('doc','ATLD-QD-01'),('crema-admin',None),('settings',None),('account',None),('password',None),('plant-telemetry',None)]:
            pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(250)
            back_patterns[r] = pg.evaluate("""()=>{
              const btns=[...document.querySelectorAll('#page [data-action="go-back"], #page [data-action^="back-"], #page .jb-icon-btn[data-action="navigate"], #page .subpage-back-row, #page .subpage-back')];
              const vis=btns.filter(e=>getComputedStyle(e).display!=='none');
              const br=document.querySelector('#page .subpage-back-row');
              const bRect=br?br.getBoundingClientRect():null;
              const tRect=document.querySelector('#page h1, #page h2, #page .subpage-title')?.getBoundingClientRect();
              return {count:vis.length, texts:vis.map(e=>e.textContent.trim().replace(/\\s+/g,' ').slice(0,30)), hasBackRow:!!br, backRowH:bRect?Math.round(bRect.height):null, titleTop:tRect?Math.round(tRect.top):null, tabbarActive:document.querySelector('.tabbar .tab-item.active')?.getAttribute('href')};
            }""")
        luong_c['subpageConsistency'] = back_patterns
        b.close()

    # Merge into metrics.json
    mpath = os.path.join(ROOT, 'metrics.json')
    data = json.load(open(mpath, encoding='utf-8'))
    data['luongC'] = luong_c
    json.dump(data, open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('DONE Luong C + 360 variants!')

if __name__ == '__main__':
    main()
