"""Full mobile audit runner: Stream A (metrics) + Stream B (screenshot matrix + edge states) + Stream C (interactive & CPU 4x perf)."""
import glob, json, os, time
from common import *

MEASURE = open(os.path.join(os.path.dirname(__file__), 'measure.js'), encoding='utf-8').read()
FIRST = [
    '[data-action="open-ticket"]', '.jobin-card', 'article.story', '.thank-card', '.wall-card',
    '.conv-row-btn', '.doc-card', '.hr-service-card', '[data-action^="open-"]',
    '[data-action="read-document"]', '.telemetry-kpi-card', '.panel', 'form .field', 'section'
]

MAIN_SCREENS = [
    ('shell', 'login', None, None),
    ('home', 'dashboard', 'home', None),
    ('tickets', 'list', 'tickets', None),
    ('tickets', 'hr-services', 'hr', None),
    ('recruitment', 'list', 'recruitment', None),
    ('crema', 'chat', 'chatbot', None),
    ('news', 'feed', 'news', None),
    ('recognition', 'wall', 'recognition', None),
    ('shell', 'more', 'more', None),
    ('settings', 'main', 'settings', None),
]

SEC_SCREENS = [
    ('tickets', 'create', 'ticket-new', None),
    ('tickets', 'detail', 'ticket', 'T1'),
    ('tickets', 'lookup', 'ticket-lookup', None),
    ('tickets', 'scan', 'scan', None),
    ('tickets', 'sla-report', 'sla-report', None),
    ('recruitment', 'job-new', 'job-new', None),
    ('recruitment', 'job-detail', 'job-detail', '0'),
    ('recruitment', 'apply-new', 'application-new', None),
    ('recruitment', 'apply-detail', 'application', 'A1'),
    ('news', 'compose', 'news-compose', None),
    ('news', 'detail', 'news-article', 'N1'),
    ('recognition', 'card-new', 'card-new', None),
    ('recognition', 'birthday', 'birthday', None),
    ('recognition', 'birthday-new', 'birthday-new', None),
    ('recognition', 'birthday-secret', 'birthday-secret', None),
    ('recognition', 'wish-detail', 'wish', 'W1'),
    ('recognition', 'report', 'recognition-report', None),
    ('crema', 'library', 'library', None),
    ('crema', 'doc-detail', 'doc', 'ATLD-QD-01'),
    ('crema', 'admin', 'crema-admin', None),
    ('settings', 'account', 'account', None),
    ('settings', 'password', 'password', None),
    ('settings', 'provision', 'provision-new', None),
    ('home', 'telemetry', 'plant-telemetry', None),
    ('shell', 'privacy', 'privacy', None),
    ('shell', 'forgot', 'forgot', None),
]

ALL_VPS = ['360x640', '375x667', '390x844', '430x932', '844x390', '768x1024', '1024x768']
SEC_VPS = ['360x640', '390x844', '430x932', '844x390', '768x1024']

def clean_old_temp():
    for f in glob.glob(os.path.join(SHOTS, '_*.png')):
        try: os.remove(f)
        except OSError: pass

def run_matrix():
    metrics = []
    with sync_playwright() as p:
        for vp in ALL_VPS:
            is_mob = vp not in ('1024x768',)
            b, ctx = new_ctx(p, vp, mobile=is_mob)
            pg = ctx.new_page()
            # Login screen first
            pg.goto(BASE); pg.wait_for_timeout(1200)
            shot(pg, f'shell_login_default_{vp}')
            metrics.append({**pg.evaluate(MEASURE, FIRST), 'routeKey': 'login', 'viewport': vp, 'user': 'anon'})
            # Login as HR Manager (sees all routes/actions)
            pg.evaluate("()=>{const f=document.querySelector('#login-form'); f && authenticate(f)}")
            pg.select_option('#login-username', 'ILD-003')
            pg.evaluate("()=>{const f=document.querySelector('#login-form'); f && authenticate(f)}")
            pg.wait_for_timeout(1400)

            for mod, scr, r, prm in MAIN_SCREENS:
                if r is None: continue
                pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(650)
                shot(pg, f'{mod}_{scr}_default_{vp}')
                m = pg.evaluate(MEASURE, FIRST)
                m['routeKey'] = r; m['viewport'] = vp; m['user'] = 'ILD-003'
                metrics.append(m)

            if vp in SEC_VPS:
                for mod, scr, r, prm in SEC_SCREENS:
                    pg.evaluate("([r,p])=>go(r,p)", [r, prm]); pg.wait_for_timeout(650)
                    shot(pg, f'{mod}_{scr}_default_{vp}')
                    m = pg.evaluate(MEASURE, FIRST)
                    m['routeKey'] = r + ('/' + prm if prm else ''); m['viewport'] = vp; m['user'] = 'ILD-003'
                    metrics.append(m)
            b.close()
            print('vp done:', vp, 'rows:', len(metrics), flush=True)
    return metrics

def run_variants_and_interactions():
    extra = {}
    with sync_playwright() as p:
        # 1. Role variants at 390x844 (Engineer ILD-001, HR Handler ILD-002, Director ILD-004)
        for uid, tag in [('ILD-001', 'engineer'), ('ILD-002', 'hr-handler'), ('ILD-004', 'director')]:
            b, ctx = new_ctx(p, '390x844'); pg = ctx.new_page()
            login(pg, uid); pg.wait_for_timeout(500)
            extra[uid] = {}
            for r in ['home', 'tickets', 'recruitment', 'news', 'recognition']:
                pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(600)
                shot(pg, f'{r}_{tag}_default_390x844')
                extra[uid][r] = pg.evaluate(MEASURE, FIRST)
            # Engineer Home tabs
            if uid == 'ILD-001':
                pg.evaluate("go('home')"); pg.wait_for_timeout(500)
                for act, nm in [('home-tab', 'news'), ('home-tab', 'social')]:
                    try:
                        pg.locator(f'#page [data-home-tab="{nm}"]').click(timeout=1500)
                        pg.wait_for_timeout(400)
                        shot(pg, f'home_engineer_tab-{nm}_390x844')
                    except Exception: pass
            b.close()

        # 2. Scroll mid/bottom + Dark mode + Font scaling 150%/200% + Reduced motion + Empty filter + Extreme text + Crema sidebar & offline
        b, ctx = new_ctx(p, '390x844'); pg = ctx.new_page()
        login(pg, 'ILD-003'); pg.wait_for_timeout(500)

        # Scroll mid & bottom on heavy routes
        for mod, r in [('home', 'home'), ('tickets', 'tickets'), ('news', 'news'), ('recognition', 'recognition'), ('tickets', 'sla-report')]:
            pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(500)
            pg.evaluate("()=>{const s=$('#content-scroll'); if(s) s.scrollTop = s.scrollHeight*0.45}")
            pg.wait_for_timeout(300)
            shot(pg, f'{mod}_{r}_scroll-mid_390x844')
            pg.evaluate("()=>{const s=$('#content-scroll'); if(s) s.scrollTop = s.scrollHeight}")
            pg.wait_for_timeout(300)
            shot(pg, f'{mod}_{r}_scroll-bottom_390x844')

        # Crema: open sidebar, open attach popover, offline ask fallback
        pg.evaluate("go('chatbot')"); pg.wait_for_timeout(500)
        try:
            pg.locator('[data-action="toggle-crema-sidebar"]').first.click(timeout=1500); pg.wait_for_timeout(400)
            shot(pg, 'crema_chat_sidebar-open_390x844')
            pg.locator('[data-action="toggle-crema-sidebar"]').first.click(timeout=1500); pg.wait_for_timeout(300)
        except Exception as e: extra['crema_sidebar_err'] = str(e)[:80]
        try:
            pg.locator('[data-action="toggle-crema-attach-menu"]').first.click(timeout=1500); pg.wait_for_timeout(400)
            shot(pg, 'crema_chat_attach-open_390x844')
        except Exception as e: extra['crema_attach_err'] = str(e)[:80]
        # Offline Crema fallback
        ctx.set_offline(True)
        try:
            pg.fill('#crema-input', 'Quy định PPE ở phân xưởng?')
            pg.locator('#crema-form button[type="submit"]').click(timeout=1500)
            pg.wait_for_timeout(2200)
            shot(pg, 'crema_chat_offline-fallback_390x844')
        except Exception as e: extra['crema_offline_err'] = str(e)[:80]
        ctx.set_offline(False)

        # Recruitment job-detail tabs & modals
        pg.evaluate("go('job-detail', '0')"); pg.wait_for_timeout(600)
        shot(pg, 'recruitment_job-detail_pipeline_390x844')
        try:
            pg.locator('[data-action="toggle-job-switcher"]').first.click(timeout=1500); pg.wait_for_timeout(300)
            shot(pg, 'recruitment_job-detail_switcher-open_390x844')
        except Exception: pass
        # Open recruit status modal on A1
        pg.evaluate("openRecruitChangeStatusModal('A1')"); pg.wait_for_timeout(400)
        shot(pg, 'recruitment_modal-status_open_390x844')
        # Interactive checks: Back button with modal open & scroll behind modal
        extra['interactive'] = {}
        scroll_before = pg.evaluate("()=>$('#content-scroll').scrollTop = 120")
        pg.evaluate("()=>$('#content-scroll').scrollTop = 300")
        scroll_after = pg.evaluate("()=>$('#content-scroll').scrollTop")
        extra['interactive']['scrollBehindModalChanged'] = (scroll_after != 120)
        pg.go_back(); pg.wait_for_timeout(400)
        extra['interactive']['backClosesModalOnly'] = pg.evaluate("() => ({ modalOpen: !!document.querySelector('#modal-root .modal'), hash: location.hash })")
        pg.evaluate("closeModal && closeModal(true)")

        # Search modal & Account modal & Settings modal
        pg.evaluate("openSearch()"); pg.wait_for_timeout(400)
        shot(pg, 'shell_search_open_390x844')
        pg.evaluate("closeModal && closeModal(true)")

        # 0-result filter on tickets
        pg.evaluate("go('tickets')"); pg.wait_for_timeout(500)
        pg.evaluate("()=>{ state.ticketFilter.stage='done'; state.ticketFilter.mine=true; renderPage(); }")
        pg.wait_for_timeout(300)
        pg.evaluate("()=>{ const s=$('#ticket-search-input'); if(s){s.value='zzzznotfound'; s.dispatchEvent(new Event('input',{bubbles:true}))} }")
        pg.wait_for_timeout(350)
        shot(pg, 'tickets_list_empty-filter_390x844')
        pg.evaluate("()=>{ state.ticketFilter={stage:'all',type:'all',priority:'all',mine:false,sort:'sla'}; }")

        # Extreme Vietnamese text (in-memory only, reload restores clean)
        pg.evaluate("""()=>{
          db.tickets[0].title = 'Đề nghị kiểm tra bổ sung phụ cấp độc hại nhiệt độ cao khu vực buồng sấy phun số 03 — Nguyễn Thị Phượng Hằng (Kỹ sư vận hành thiết bị áp lực cao)';
          db.tickets[1].title = 'AAAAABBBBBCCCCCDDDDDEEEEEFFFFFGGGGGHHHHHIIIIIJJJJJKKKKKLLLLLMMMMMNNNNNOOOOO';
          go('tickets');
        }""")
        pg.wait_for_timeout(500)
        extra['extremeTextOverflow'] = pg.evaluate("()=>({docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth})")
        shot(pg, 'tickets_list_extreme-text_390x844')

        # Reload cleanly to wipe in-memory mutation
        pg.evaluate("()=>{localStorage.clear(); sessionStorage.clear();}")
        pg.goto(BASE); login(pg, 'ILD-003')

        # Dark mode on key screens
        pg.evaluate("()=>{ Settings.set('theme','dark'); Settings.applyTheme(); }")
        pg.wait_for_timeout(400)
        for mod, r in [('home', 'home'), ('tickets', 'tickets'), ('crema', 'chatbot'), ('recognition', 'recognition'), ('shell', 'more')]:
            pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(500)
            shot(pg, f'{mod}_{r}_dark_390x844')
        pg.evaluate("()=>{ Settings.set('theme','light'); Settings.applyTheme(); }")

        # Density: compact vs comfortable on tickets
        pg.evaluate("()=>{ Settings.set('density','comfortable'); go('tickets'); }"); pg.wait_for_timeout(500)
        extra['densityComfortable'] = pg.evaluate(MEASURE, FIRST)
        shot(pg, 'tickets_list_comfortable_390x844')
        pg.evaluate("()=>{ Settings.set('density','compact'); }")

        # Font scaling 150% and 200% (simulated via html font-size)
        for pct, sz in [('150', '24px'), ('200', '32px')]:
            pg.evaluate(f"()=>{{ document.documentElement.style.fontSize='{sz}'; go('tickets'); }}"); pg.wait_for_timeout(500)
            extra[f'font{pct}_tickets'] = pg.evaluate(MEASURE, FIRST)
            shot(pg, f'tickets_list_font{pct}_390x844')
            pg.evaluate(f"()=>{{ go('home'); }}"); pg.wait_for_timeout(400)
            shot(pg, f'home_dashboard_font{pct}_390x844')
        pg.evaluate("()=>{ document.documentElement.style.fontSize=''; }")

        # Input focus simulation & check sticky/scroll
        pg.evaluate("go('ticket-new')"); pg.wait_for_timeout(500)
        pg.locator('#ticket-form input, #ticket-form textarea').first.focus()
        pg.wait_for_timeout(300)
        shot(pg, 'tickets_create_input-focus_390x844')

        # Orientation switch mid-flow (390x844 -> 844x390 while modal open)
        pg.evaluate("openPassword(false)"); pg.wait_for_timeout(300)
        pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(400)
        shot(pg, 'shell_modal-password_rotate-landscape_844x390')
        pg.evaluate("closeModal && closeModal(true)")
        pg.set_viewport_size({'width': 390, 'height': 844})

        # CPU 4x throttling performance probe
        cdp = ctx.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        perf = {}
        for r in ['home', 'tickets', 'recruitment', 'recognition', 'chatbot']:
            t0 = time.perf_counter()
            pg.evaluate(f"go('{r}')"); pg.wait_for_timeout(100)
            dt = round((time.perf_counter() - t0) * 1000, 1)
            # scroll jank probe via rAF frames during scroll
            frames = pg.evaluate("""()=>new Promise(res=>{
              const s=$('#content-scroll'); if(!s) return res([]);
              const ts=[]; let k=0;
              function step(){ ts.push(performance.now()); s.scrollTop += 60; if(++k<15) requestAnimationFrame(step); else res(ts); }
              requestAnimationFrame(step);
            })""")
            deltas = [round(frames[i+1]-frames[i],1) for i in range(len(frames)-1)] if len(frames)>1 else []
            perf[r] = {'navMs': dt, 'avgFrameMs': round(sum(deltas)/len(deltas),1) if deltas else None, 'maxFrameMs': max(deltas) if deltas else None}
        extra['cpu4xPerf'] = perf
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        b.close()

    return extra

if __name__ == '__main__':
    clean_old_temp()
    m = run_matrix()
    ex = run_variants_and_interactions()
    out = {'matrix': m, 'variantsAndPerf': ex}
    json.dump(out, open(os.path.join(ROOT, 'metrics.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('DONE metrics.json, matrix rows:', len(m))
