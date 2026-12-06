"""Regression checks for the built portfolio. Requires Python Playwright and Chromium."""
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


def check_journey(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    isolate_providers(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.wait_for_function("window.SceneEngine && document.body.dataset.sceneState === '3d'")
    assert not page.evaluate("SceneEngine.getDiagnostics().reducedMotion")
    page.wait_for_function("document.getAnimations().some(a => a.animationName === 'hud-spin-cw')")
    page.goto(base + "/?motion=reduced")
    expect(page.locator("body")).to_have_attribute("data-scene-state", "3d")
    expect(page.locator("body")).to_have_attribute("data-motion", "reduced")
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
    page.locator("#btn-overview-mode").click()
    assert_route(page, base, "/")
    assert not errors, errors
    page.close()
    print(f"{width}x{height}: motion, navigation, canonical and history passed", flush=True)


def check_direct_video(browser, base, station, mode):
    page = browser.new_page(java_script_enabled=(mode != "no-script"), viewport={"width": 390, "height": 844})
    requests = isolate_providers(page)
    if mode == "no-webgl":
        page.route("**/three.min.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
        page.route("**/CSS3DRenderer.js", lambda route: route.fulfill(content_type="text/javascript", body=""))
    page.goto(base + station["permalink"] + "?motion=reduced")
    scene = {"3d": "3d", "no-webgl": "fallback", "no-script": "static"}[mode]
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

    # A short notch used to travel less than half a station and snap back.
    page.mouse.wheel(0, 40)
    expect_station(1)
    page.locator("#chat-stream").dispatch_event("wheel", {"deltaY": 120})
    page.wait_for_timeout(250)  # Allow the wheel handler's idle timer to fire.
    expect_station(1)
    page.mouse.wheel(0, -40)
    expect_station(0)
    page.locator("#viewport").dispatch_event("wheel", {"deltaMode": 1, "deltaY": 1})
    expect_station(1)

    # One continuous burst can still cross multiple stations.
    page.evaluate("""() => {
        for (let i = 0; i < 3; i++) {
            document.querySelector('#viewport').dispatchEvent(new WheelEvent('wheel', {
                deltaY: 120, bubbles: true, cancelable: true
            }));
        }
    }""")
    expect_station(3)
    page.close()
    print("Wheel: short notch both ways, line units, chat and continuous scrolling passed", flush=True)


def main():
    handler = partial(QuietHandler, directory=str(ROOT / "_site"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}"
        browser = playwright.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        try:
            check_wheel(browser, base)
            for width, height in [(1440, 900), (768, 1024), (390, 844)]:
                check_journey(browser, base, width, height)
            for provider in ("drive", "youtube"):
                station = next(node for node in STATIONS if node["mediaType"] == provider)
                for mode in ("3d", "no-webgl", "no-script"):
                    check_direct_video(browser, base, station, mode)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
