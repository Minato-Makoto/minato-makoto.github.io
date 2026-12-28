"""Regression checks for the built Arkshift × P3R portfolio. Requires Python Playwright and Chromium."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "_data/catalog.json").read_text(encoding="utf-8"))
PUBLIC_URL = CATALOG["site"]["url"]
STATIONS = CATALOG["nodes"]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def isolate_providers(page):
    player_documents = []

    def handle(route):
        if route.request.resource_type == "document":
            player_documents.append(route.request.url)
            route.fulfill(content_type="text/html", body="<p>Player fixture</p>")
        else:
            route.abort()

    page.route("https://**/*", handle)
    return player_documents


def assert_route(page, base, path):
    expect(page).to_have_url(base + path)
    expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", PUBLIC_URL + path)
    expect(page.locator('meta[property="og:url"]')).to_have_attribute("content", PUBLIC_URL + path)
    # Compare against the built permalink, independently of the client route table.
    html = (ROOT / "_site" / path.strip("/") / "index.html").read_text(encoding="utf-8")
    actual, expected = page.evaluate("""head => {
        const read = doc => [
            doc.title,
            ...Array.from(doc.querySelectorAll('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]'),
                          tag => [tag.name || tag.getAttribute("property"), tag.content]),
            JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)
        ];
        return [read(document), read(new DOMParser().parseFromString(head, "text/html"))];
    }""", html.split("</head>")[0])
    assert actual == expected, f"Head diverged from static HTML on {path}"


def check_boot(browser, base):
    # Hold the deferred engine until the browser has painted the static document.
    for width, height, path in [(1440, 900, "/"), (390, 844, STATIONS[0]["permalink"])]:
        page = browser.new_page(viewport={"width": width, "height": height})
        isolate_providers(page)
        pending = []
        page.route("**/scene-engine.js", lambda route: pending.append(route))
        page.goto(base + path, wait_until="commit")
        page.wait_for_function("document.readyState === 'interactive'")
        expect(page.locator("#scene-boot svg")).to_be_visible()
        expect(page.locator(".seo-fallback-shell")).to_be_hidden()
        expect(page.locator("#intro-gate")).to_be_hidden()
        pending.pop().continue_()
        expect(page.locator("#scene-boot")).to_be_hidden()
        expect(page.locator(".seo-fallback-shell")).to_be_hidden()
        expect(page.locator("#btn-enter-map" if path == "/" else "#profile-cover")).to_be_visible()
        page.close()

    for failure in ("no-script", "scene-engine.js", "intro-gate.js"):
        page = browser.new_page(java_script_enabled=(failure != "no-script"))
        isolate_providers(page)
        if failure != "no-script":
            page.route("**/" + failure, lambda route: route.abort())
        page.goto(base)
        expect(page.locator("#scene-boot")).to_be_hidden()
        expect(page.locator("#intro-gate")).to_be_hidden()
        expect(page.locator(".seo-fallback-shell h1")).to_be_visible()
        page.close()
    print("Boot: delayed engine, direct node, no JS and missing scripts passed", flush=True)


def check_journey(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    expect(page.locator("#intro-gate button")).to_have_count(1)
    expect(page.locator("#intro-gate button")).to_have_text("Start")
    expect(page.locator("#intro-gate .rain-field canvas")).to_be_visible()
    expect(page.locator("#btn-toggle-motion")).to_have_count(0)
    expect(page.locator("#intro-viewfinder .intro-corner")).to_have_count(4)
    page.emulate_media(reduced_motion="no-preference")
    page.goto(base)
    page.wait_for_function("window.SceneEngine && window.IntroGate && document.body.dataset.sceneState === '3d'")
    expect(page.locator("#intro-gate")).to_be_visible()
    page.locator("#btn-enter-map").click()
    page.wait_for_function("!SceneEngine.getDiagnostics().introOpen")
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    if width > 960:
        page.wait_for_function("document.getAnimations().some(a => a.animationName === 'mapPacketFlow')", timeout=5000)
    else:
        expect(page.locator("#routes")).to_be_hidden()
        expect(page.locator("#cards .card")).to_have_count(len(STATIONS))
        expect(page.locator("#cards .card").first).to_be_in_viewport()
    page.emulate_media(reduced_motion="reduce")
    page.goto(base)
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    expect(page.locator("#intro-gate")).to_be_visible()
    page.locator("#btn-enter-map").click()
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    assert_route(page, base, "/")
    wing_positions = []
    for station in STATIONS[:2]:
        page.locator("#btn-next-node").click()
        assert_route(page, base, station["permalink"])
        page.wait_for_function("() => !SceneEngine.getDiagnostics().stageMoving")
        if width > 960:
            # Compare tether anchors, since the left panel's content varies in height.
            wing_positions.append(page.evaluate("""() =>
                ['#left-wing-socket', '#right-wing-socket'].flatMap(selector => {
                    const r = document.querySelector(selector).getBoundingClientRect();
                    return [r.x + r.width / 2, r.y + r.height / 2];
                })"""))
        assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
        if station == STATIONS[0]:
            page.wait_for_function("document.getAnimations().some(a => a.animationName === 'energyArc')")
        else:
            # Compact layouts draw the aura in WebGL, outside the CSS animation list.
            expect(page.locator("#main-aura-canvas, #ink-aura").filter(visible=True)).to_be_visible()
    if width > 960:
        assert all(abs(a - b) < 1 for a, b in zip(*wing_positions)), wing_positions
    page.go_back()
    assert_route(page, base, STATIONS[0]["permalink"])
    page.go_forward()
    assert_route(page, base, STATIONS[1]["permalink"])
    for station in STATIONS[2:]:
        page.locator("#btn-next-node").click()
        assert_route(page, base, station["permalink"])
    page.locator("#btn-overview-mode").click()
    assert_route(page, base, "/")
    assert not errors, errors
    page.close()
    print(f"{width}x{height}: motion, navigation, canonical and history passed", flush=True)


def check_contact_rows(page):
    links = page.locator("#media .sheet-links a")
    expect(links).to_have_count(8)
    author = CATALOG["author"]
    assert links.evaluate_all("els => els.map(el => el.getAttribute('href'))") == [
        "mailto:" + author["email"], "tel:" + author["phoneE164"],
        *(s["url"] for s in author["socials"]),
    ]
    assert links.evaluate_all("""els => {
        const rects = els.map(el => el.getBoundingClientRect());
        const [email, phone, firstSocial] = rects;
        return email.top === phone.top && email.bottom < firstSocial.top &&
            rects.slice(2).every(r => r.top === firstSocial.top) &&
            els.every(el => el.scrollWidth <= el.clientWidth);
    }"""), "Node 00 contacts must fit two rows"


def check_node00_dossier_and_witness(browser, base):
    page = browser.new_page(viewport={"width": 1600, "height": 900}, reduced_motion="reduce")
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + STATIONS[0]["permalink"])
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    expect(page.locator("body")).to_have_attribute("data-mode", "node")
    skills = STATIONS[0]["dossier"]["skills"]
    meters = page.locator("#dossier .status-meter")
    expect(meters).to_have_count(len(skills))
    expect(meters.locator(".status-meter-val")).to_have_text([f"{s['pct']}%" for s in skills])
    expect(meters.filter(has=page.locator(".status-arc")).locator(".status-meter-name")).to_have_text("Generalist")
    page.wait_for_function("""() => document.getAnimations().some(a => a.animationName === 'energyArc')""")
    expect(page.locator("#profile-cover .rain-field canvas")).to_be_visible()
    expect(page.locator("#btn-toggle-directory, #directory-drawer")).to_have_count(0)
    page.keyboard.press("g")
    page.locator('#chat-prompts [data-slot="explore"]').click()
    expect(page.locator("#chat-stream")).to_contain_text(CATALOG["witness"]["exploreDesktop"])
    assert_route(page, base, STATIONS[0]["permalink"])
    expect(page.locator("#profile-cover h2")).to_have_text(CATALOG["author"]["name"])
    expect(page.locator("#detail button:visible").filter(has_text="Mở hồ sơ")).to_have_count(1)
    expect(page.locator("#hero .deck")).to_be_hidden()
    expect(page.locator("#actions")).to_be_hidden()
    expect(page.locator("#chat-prompts.choices-grid-2x2 .prompt-chip")).to_have_count(4)
    expect(page.locator("#media")).to_be_hidden()

    # The profile floats continuously. Click its visible center without waiting for a static box.
    play = page.locator("#play")
    expect(play).to_be_in_viewport()
    box = play.bounding_box()
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    expect(page.locator("#media")).to_be_visible()
    expect(page.locator('#media .sheet[data-sheet-kind="profile"]')).to_be_visible()
    expect(page.locator("#crown-node00-icon")).to_be_visible()
    expect(page.locator("#media .timeline-card")).to_have_count(6)
    for company in ["Bee Nguyen", "Tebi"]:
        expect(page.locator("#media")).to_contain_text(company)
    check_contact_rows(page)
    for card in page.locator("#media .timeline-card").all():
        expect(card).to_have_css("opacity", "1")
    expect(page.locator("#media")).to_contain_text("29.03.1997")
    expect(page.locator("#media")).to_contain_text("minatokiva@gmail.com")

    page.locator("#media .sheet-links a").first.focus()
    page.keyboard.press("ArrowDown")
    expect(page.locator("#media")).to_be_visible()
    page.locator("#close-media").click()
    expect(page.locator("#play")).to_be_focused()
    for selector in ("#chat-stream", "#description"):
        page.locator(selector).focus()
        page.keyboard.press("ArrowUp")
        assert_route(page, base, STATIONS[0]["permalink"])
    expect(page.locator("#media")).to_be_hidden()
    assert page.evaluate("SceneEngine.getDiagnostics().cardClearsHud")
    assert not errors, errors
    page.close()
    print("Node 00: 5 status bars, Witness grid, animated timeline and keyboard passed", flush=True)


def check_blueprint(browser, base, width):
    station = STATIONS[1]
    data = station["dossier"]
    page = browser.new_page(viewport={"width": width, "height": 640 if width == 320 else 844}, reduced_motion="reduce")
    page.set_default_timeout(6000)
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Exercise the clipboard integration without touching the user's clipboard.
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async text => {window.copied = text;}}
    });""")
    url = base + station["permalink"]
    page.goto(url)
    expect(page.locator("#blueprint")).to_be_visible()
    expect(page.locator("#file-heading")).to_have_text("Living Prompt là gì?")
    expect(page.locator(".bp-banner img")).to_have_attribute("src", data["mascot"])
    expect(page.locator('#cards [data-index="1"] .still img')).to_have_attribute("src", station["stageArt"])
    expect(page.locator("#description p")).to_have_text([p.replace("*", "") for p in data["authorNote"]])
    expect(page.locator("#description em")).to_have_text(["Thất lạc cõi người", "Cho tôi xin một vé đi tuổi thơ"])
    expect(page.locator("#chat-dock h2 small")).to_have_text("STAGE π.3.14")
    expect(page.locator("#file-no")).to_have_count(0)
    if width > 960:
        for w, h in [(1280, 600), (1000, 480), (width, 844)]:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_function("() => !SceneEngine.getDiagnostics().stageMoving")
            clearance = page.evaluate("""async () => {
                await document.fonts.ready;
                await new Promise(requestAnimationFrame);
                const extra = document.createElement('div');
                extra.textContent = 'Một dòng phát sinh';
                document.querySelector('#description').append(extra);
                const gap = document.querySelector('.bottom-bar nav').getBoundingClientRect().top -
                    document.querySelector('#dossier').getBoundingClientRect().bottom;
                extra.remove();
                return gap;
            }""")
            assert clearance >= 24, (w, h, clearance)
    expect(page.locator("#blueprint textarea, #blueprint [data-medium]")).to_have_count(0)
    photos = page.locator(".bp-gallery button")
    expect(photos).to_have_count(3)
    assert photos.evaluate_all("""buttons => {
        const [a,b,c] = buttons.map(el => el.getBoundingClientRect());
        return a.y === b.y && b.y === c.y && a.right <= b.left && b.right <= c.left;
    }""")
    code = page.locator("#bp-code")
    copy = page.locator("#bp-copy")
    for lang in ("en", "vi"):
        page.locator(f'.bp-body [data-lang="{lang}"]').click()
        copy.click()
        assert page.evaluate("window.copied") == code.text_content() == data["instruction"][lang]
    viewer = page.locator("#bp-viewer")
    def viewer_positions():
        return viewer.evaluate("""el => ['#bp-large', '.bp-options', '#bp-note', '.bp-tools'].map(selector =>
            el.querySelector(selector).getBoundingClientRect().top)""")

    for i, ex in enumerate(data["examples"]):
        photos.nth(i).click()
        expect(viewer).to_be_visible()
        expect(viewer.locator("#bp-view-title")).to_have_text(data["heading"])
        for selector in (".bp-engine-col", ".bp-gallery button:first-child .bp-model-tag"):
            colors = page.locator(selector).evaluate_all("els => els.map(el => getComputedStyle(el).backgroundColor)")
            assert len(set(colors)) == 2, (selector, colors)
        gemini_src = (ex.get("images") or {}).get("gemini") or ex["image"]
        gpt_src = (ex.get("images") or {}).get("gpt")
        expect(viewer.locator("#bp-large")).to_have_attribute("src", gemini_src)
        assert viewer.locator("#bp-large").evaluate(
            "async el => {await el.decode(); return el.naturalWidth >= 900 && el.naturalHeight > el.naturalWidth;}"
        )
        expect(viewer.locator("#bp-large-gpt")).to_be_visible()
        expect(viewer.locator("#bp-large-gpt")).to_have_attribute("src", gpt_src)
        expect(viewer.locator("#bp-large-gpt")).to_have_attribute("alt", ex["gptAlt"])
        assert viewer.locator("#bp-large-gpt").evaluate(
            "async el => {await el.decode(); return el.naturalWidth === 960 && el.naturalHeight === 1280;}"
        )
        expect(viewer.locator("#bp-note span:visible")).to_have_text(ex["note"].replace("*", ""))
        before = viewer_positions()
        for tab in viewer.locator("[data-variant]").all():
            tab.click()
            assert viewer_positions() == before, "Changing image shifted the viewer"
        viewer.locator(f'[data-variant="{i}"]').click()
        for lang in ("vi", "en"):
            viewer.locator(f'[data-lang="{lang}"]').click()
            assert viewer_positions() == before, "Changing language shifted the viewer"
            viewer.locator("#bp-copy-example").click()
            assert page.evaluate("window.copied") == ex[lang]
        page.keyboard.press("ArrowRight")
        expect(page.locator("#bp-example")).to_have_text(data["examples"][(i + 1) % 3]["en"])
        viewer.locator('[data-variant="2"]').click()
        expect(page.locator("#bp-example")).to_have_text(data["examples"][2]["en"])
        if i == 0:
            viewer.locator("#bp-close").click()
        else:
            page.keyboard.press("Escape")
        expect(viewer).to_be_hidden()
        expect(photos.nth(i)).to_be_focused()
        expect(page).to_have_url(url)
    page.evaluate("() => { navigator.clipboard.writeText = async () => {throw Error('denied')}; }")
    copy.click()
    expect(copy).to_contain_text("Chép thủ công")
    assert page.evaluate("getSelection().toString()") == code.text_content()
    for slot in ("roleDetail", "techDetail", "makingOf", "why"):
        page.locator(f'#chat-prompts [data-slot="{slot}"]').click()
        expect(page.locator("#chat-stream")).to_contain_text(station[slot])
    page.locator("#btn-next-node").click()
    expect(page.locator("#blueprint")).to_be_hidden()
    page.go_back()
    expect(code).to_have_text(data["instruction"]["vi"])
    page.locator("#btn-overview-mode").click()
    if width > 960:
        page.wait_for_function("""() => {
            const [a,b] = [...document.querySelectorAll('#cards .card')].map(el => el.getBoundingClientRect());
            return a.right < b.left && Math.abs(a.y + a.height/2 - b.y - b.height/2) < 40;
        }""")
    assert not errors, errors
    page.close()
    print(f"{width}px: Blueprint images, viewer, guide, clipboard and Witness passed", flush=True)


def check_stacked_media(browser, base, width, reduced):
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=True)
    isolate_providers(page)
    page.emulate_media(reduced_motion="reduce" if reduced else "no-preference")
    page.goto(base + "/?intro=0")
    for index in (0, 4, 12):
        page.locator(f'#cards .card[data-index="{index}"]').tap()
        prompts = page.locator("#chat-prompts .prompt-chip")
        expect(prompts).to_have_count(4)
        assert prompts.evaluate_all("""buttons => {
            const [a,b,c,d] = buttons.map(el => el.getBoundingClientRect());
            return a.y === b.y && c.y === d.y && a.bottom <= c.y && a.right <= b.x &&
                   buttons.every(el => el.scrollWidth <= el.clientWidth);
        }"""), f"Witness must fit in two rows at {width}px"
        opener = page.locator("#play" if index == 0 else '#chat-prompts [data-slot="media"]')
        opener.tap()
        expect(page.locator("#media")).to_be_in_viewport(ratio=0.99)
        expect(page.locator("#close-media")).to_be_in_viewport(ratio=0.99)
        if index == 0:
            check_contact_rows(page)
        if index in (4, 12):
            expect(page.locator("#media iframe")).to_be_in_viewport(ratio=0.99)
        else:
            cards = page.locator("#media .timeline-card")
            expect(cards).to_have_count(6)
            for card in cards.all():
                expect(card).to_have_css("opacity", "1")
        page.locator("#close-media").tap()
        expect(page.locator("#media")).to_be_hidden()
        expect(opener).to_be_focused()
        expect(opener).to_be_in_viewport()
        if index == 0:
            page.locator('#chat-prompts [data-slot="explore"]').tap()
            expect(page.locator("#chat-stream")).to_contain_text(CATALOG["witness"]["exploreTouch"])
            expect(page.locator("#media")).to_be_hidden()
            assert page.evaluate("SceneEngine.getDiagnostics().activeNodeIndex") == 0
        page.locator("#btn-overview-mode").tap()
        expect(page.locator("#detail")).to_be_hidden()
    page.close()
    print(f"{width}px: Witness 2x2, media placement and return focus passed (reduced={reduced})", flush=True)


def check_direct_video(browser, base, station, mode):
    page = browser.new_page(reduced_motion="reduce", java_script_enabled=(mode != "no-script"), viewport={"width": 390, "height": 844})
    requests = isolate_providers(page)
    if mode == "no-3d":
        page.route("**/arkshift-fx.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
    page.goto(base + station["permalink"])
    scene = {"3d": "3d", "no-3d": "fallback", "no-script": "static"}[mode]
    expect(page.locator("body")).to_have_attribute("data-scene-state", scene)
    container = ".node-media-slot" if mode == "3d" else ".seo-player-frame"
    player = page.locator(container + " iframe")
    expected = station["video"]["embedUrl"]
    expect(player).to_have_attribute("src", expected)
    expect(player.content_frame.get_by_text("Player fixture")).to_be_visible()
    expect(page.locator("iframe")).to_have_count(1)
    assert requests == [expected], (station["slug"], mode, requests)
    page.close()
    print(f"{station['slug']} ({mode}): one player document", flush=True)


def check_full_motion_default(browser, base):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    isolate_providers(page)
    page.goto(base + "/")
    expect(page.locator("#intro-gate .rain-field canvas")).to_be_visible()
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    page.locator("#btn-enter-map").click()
    expect(page.locator("#intro-gate")).to_be_hidden()
    page.locator("#btn-next-node").click()
    expect(page).to_have_url(base + STATIONS[0]["permalink"])
    page.wait_for_function("""() => {
        const animations = document.getAnimations().map(a => a.animationName);
        return animations.includes('energySpark') && animations.includes('energyArc');
    }""")
    assert page.evaluate("""() => {
        const duration = (bar, name) => bar.getAnimations({subtree:true})
            .find(a => a.animationName === name).effect.getTiming().duration;
        const max = document.querySelector('.status-meter.is-full');
        const charging = document.querySelector('.status-meter:not(.is-full)');
        return duration(max, 'energyFlow') === 1800 && duration(charging, 'energyFlow') === 3400 &&
            duration(max, 'energyArc') / max.querySelectorAll('.status-arc path').length === 120;
    }""")
    page.reload()
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    page.close()
    print("Full FX default: intro, navigation, animated charge and lightning passed", flush=True)


def check_wheel(browser, base):
    page = browser.new_page(viewport={"width": 1000, "height": 670}, reduced_motion="no-preference")
    isolate_providers(page)
    page.goto(base + STATIONS[0]["permalink"])
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    expect(page.locator("#profile-cover .intro-corner")).to_have_count(4)
    page.wait_for_function("""skills => {
        const bars = Array.from(document.querySelectorAll('.status-fill.is-charged'));
        return bars.length === skills.length && bars.every((bar, i) => {
            const names = bar.getAnimations({subtree:true}).map(a => a.animationName);
            const pct = skills[i].pct;
            return Math.abs(bar.offsetWidth - bar.parentElement.clientWidth * pct / 100) <= 1 &&
                ['energyFlow','energySpark'].every(name => names.includes(name)) &&
                names.includes('energyArc') === (pct === 100);
        });
    }""", arg=STATIONS[0]["dossier"]["skills"])
    page.mouse.move(5, 150)

    def expect_station(index):
        station = STATIONS[index]
        expect(page).to_have_url(base + station["permalink"])
        expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", PUBLIC_URL + station["permalink"])
        page.wait_for_function(
            """id => {
                const state = SceneEngine.getDiagnostics();
                return state.activeNodeId === id && state.arrivedNodeId === id && !state.stageMoving;
            }""", arg=station["id"], timeout=20000,
        )

    page.mouse.wheel(0, 40)
    expect_station(1)
    page.locator("#chat-stream").dispatch_event("wheel", {"deltaY": 120})
    page.wait_for_timeout(250)
    expect_station(1)
    page.mouse.wheel(0, -40)
    expect_station(0)
    page.locator("#viewport").dispatch_event("wheel", {"deltaMode": 1, "deltaY": 1})
    expect_station(1)

    page.evaluate("""() => {
        for (let i = 0; i < 3; i++) {
            document.querySelector('#viewport').dispatchEvent(new WheelEvent('wheel', {
                deltaY: 120, bubbles: true, cancelable: true
            }));
        }
    }""")
    expect_station(3)
    # A later navigation command must supersede a wheel burst still in its 75ms window.
    for button, expected in (("btn-next-node", STATIONS[4]["permalink"]), ("btn-overview-mode", "/")):
        page.evaluate("""id => {
            window.dispatchEvent(new WheelEvent('wheel', {deltaY: 50, cancelable: true}));
            document.getElementById(id).click();
        }""", button)
        page.wait_for_timeout(160)
        expect(page).to_have_url(base + expected)
    page.close()
    print("Wheel: short notch both ways, line units, chat and continuous scrolling passed", flush=True)


def main():
    handler = partial(QuietHandler, directory=str(ROOT / "_site"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}"
        browser = playwright.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        try:
            check_boot(browser, base)
            for width in (1440, 320):
                check_blueprint(browser, base, width)
            check_node00_dossier_and_witness(browser, base)
            check_full_motion_default(browser, base)
            check_wheel(browser, base)
            for width, height in [(1440, 900), (768, 1024), (390, 844)]:
                check_journey(browser, base, width, height)
            check_stacked_media(browser, base, 320, True)
            check_stacked_media(browser, base, 390, False)
            for provider in ("drive", "youtube"):
                station = next(node for node in STATIONS if node["mediaType"] == provider)
                for mode in ("3d", "no-3d", "no-script"):
                    check_direct_video(browser, base, station, mode)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
