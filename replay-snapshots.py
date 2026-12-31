"""Replay archived NBA snapshots against Pages assets without contacting providers."""
import json
import os
import subprocess
from datetime import datetime, timezone
from functools import lru_cache
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

SITE = 'https://kfarris85.github.io/kfarris85-sportschat-/'
COMMITS = ('901cab12b31a77515de386ac4de7e7ed68cd989a',
           '8c47b5a821d9a6aef1c23eca0c8e21d823a2ff0d')
history = [json.loads(subprocess.check_output(
    ['git', 'show', sha + ':snapshots/latest.json'])) for sha in COMMITS]


@lru_cache
def asset(url):
    return subprocess.check_output(['curl', '-fsS', '--max-time', '20', url])


def replay(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 850},
                            service_workers='block')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    index = 0
    requests = []

    def intercept(route):
        url = route.request.url
        if url == 'https://raw.githubusercontent.com/kfarris85/kfarris85-sportschat-data-/main/snapshots/latest.json':
            requests.append(index)
            return route.fulfill(json=history[index])
        if url.startswith(SITE):
            path = urlsplit(url).path
            mime = 'text/css' if path.endswith('.css') else (
                'text/javascript' if path.endswith('.js') else 'text/html')
            return route.fulfill(body=asset(url), content_type=mime)
        return route.abort()

    page.route('**/*', intercept)
    page.clock.install(time=datetime(2026, 12, 27, 4, 23, 20, tzinfo=timezone.utc))
    page.goto(SITE)
    card = page.locator('article:has([data-game="NBA:401910194"])')
    scores = card.locator('.score b')
    expect(scores).to_have_text(['47', '28'])
    expect(card).to_contain_text('7:36 - 2nd')
    expect(card.locator('.live')).to_have_count(0)
    assert page.locator('#day').input_value() == '2026-12-26'
    index = 1
    page.clock.fast_forward(1515000)
    expect(scores).to_have_text(['68', '47'])
    expect(card).to_contain_text('Halftime')
    expect(card).to_contain_text('HTTP Date')
    expect(card.locator('.live')).to_have_count(0)
    index = 0
    page.clock.fast_forward(45000)
    expect(page.locator('#notice')).not_to_contain_text('Refreshing')
    assert requests[-2:] == [1, 0], requests
    expect(scores).to_have_text(['68', '47'])
    page.clock.fast_forward(90000)
    expect(page.locator('#notice')).not_to_contain_text('Refreshing')
    expect(card).to_contain_text('11:48')
    expect(card).not_to_contain_text('11:23')
    expect(scores).to_have_text(['68', '47'])
    expect(card).to_contain_text('STALE')
    expect(card).to_contain_text('Status unconfirmed')
    expect(card.locator('.live')).to_have_count(0)
    assert not errors, errors
    print(width, 'NBA replay passed', requests)
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for width in (320, 390, 1280):
        replay(browser, width)
    browser.close()
