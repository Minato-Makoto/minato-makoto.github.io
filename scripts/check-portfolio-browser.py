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
    expect(page).to_have_url(base + path + "?motion=reduced")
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


def check_journey(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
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
    page.goto(base + "/?motion=reduced")
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    expect(page.locator("body")).to_have_attribute("data-motion", "reduced")
    expect(page.locator("#intro-gate")).to_be_visible()
    page.locator("#btn-enter-map").click()
    assert page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    assert_route(page, base, "/")
    for station in STATIONS[:2]:
        page.locator("#btn-next-node").click()
        assert_route(page, base, station["permalink"])
        animations = page.evaluate("document.getAnimations().map(a => a.animationName).filter(Boolean)")
        assert not animations, animations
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


def check_node00_dossier_and_witness(browser, base):
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + STATIONS[0]["permalink"] + "?motion=reduced")
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    expect(page.locator("body")).to_have_attribute("data-mode", "node")
    expect(page.locator("#dossier .status-meter")).to_have_count(5)
    expect(page.locator("#crown-node00-icon")).to_be_visible()
    expect(page.locator("#poster img")).to_have_attribute("src", "/assets/images/arkshift/node-00-stage.svg")
    expect(page.locator("#chat-prompts.choices-grid-2x2 .prompt-chip")).to_have_count(4)
    expect(page.locator("#media")).to_be_hidden()

    page.locator("#play").click()
    expect(page.locator("#media")).to_be_visible()
    expect(page.locator('#media .sheet[data-sheet-kind="profile"]')).to_be_visible()
    expect(page.locator("#media .timeline-card")).to_have_count(6)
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
    print("Node 00: 5 status bars, Witness grid, reduced-motion timeline and keyboard passed", flush=True)


def check_stacked_media(browser, base, width, reduced):
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=True)
    isolate_providers(page)
    page.goto(base + ("/?intro=0&motion=reduced" if reduced else "/?intro=0"))
    for index in (0, 4, 12):
        page.locator(f'#cards .card[data-index="{index}"]').tap()
        prompts = page.locator("#chat-prompts .prompt-chip")
        expect(prompts).to_have_count(4)
        assert prompts.evaluate_all("""buttons => {
            const [a,b,c,d] = buttons.map(el => el.getBoundingClientRect());
            return a.y === b.y && c.y === d.y && a.bottom <= c.y && a.right <= b.x &&
                   buttons.every(el => el.scrollWidth <= el.clientWidth);
        }"""), f"Witness must fit in two rows at {width}px"
        opener = page.locator('#chat-prompts [data-slot="media"]')
        opener.tap()
        expect(page.locator("#media")).to_be_in_viewport(ratio=0.99)
        expect(page.locator("#close-media")).to_be_in_viewport(ratio=0.99)
        if index == 12:
            expect(page.locator("#media iframe")).to_be_in_viewport(ratio=0.99)
        else:
            cards = page.locator("#media .timeline-card, #media .roster-card")
            expect(cards).to_have_count(6 if index == 0 else 4)
            for card in cards.all():
                expect(card).to_have_css("opacity", "1")
        page.locator("#close-media").tap()
        expect(page.locator("#media")).to_be_hidden()
        expect(opener).to_be_focused()
        expect(opener).to_be_in_viewport()
        if index == 0:
            left_action = page.locator('#actions [data-act="toggle-media"]')
            left_action.tap()
            expect(page.locator("#media")).to_be_in_viewport(ratio=0.99)
            page.keyboard.press("Escape")
            expect(left_action).to_be_focused()
        page.locator("#btn-overview-mode").tap()
        expect(page.locator("#detail")).to_be_hidden()
    page.close()
    print(f"{width}px: Witness 2x2, media placement and return focus passed (reduced={reduced})", flush=True)


def check_direct_video(browser, base, station, mode):
    page = browser.new_page(java_script_enabled=(mode != "no-script"), viewport={"width": 390, "height": 844})
    requests = isolate_providers(page)
    if mode == "no-3d":
        page.route("**/arkshift-fx.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
    page.goto(base + station["permalink"] + "?motion=reduced")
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


def check_wheel(browser, base):
    page = browser.new_page(viewport={"width": 1000, "height": 670})
    isolate_providers(page)
    page.goto(base + STATIONS[0]["permalink"])
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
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
            check_node00_dossier_and_witness(browser, base)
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
