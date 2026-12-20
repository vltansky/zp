"""Fill an external page cache. One bounded sequential batch per invocation."""
import argparse
from email.utils import parsedate_to_datetime
import json
from pathlib import Path
import re
import subprocess
import time

from lxml import html

ROOT = Path(__file__).resolve().parents[2]
FORUM = 'https://forum.zabor.zp.ua/viewtopic.php?t='
WIKI = 'https://wikimapia.org/'
WALK = 'https://vmylenko.com/2015/12/30/11-kilometriv-istoriyi-2/'
TOPICS = [31768, 43994, 51110, 52978, 63942, 71683, 72117]
# Sample cited pages and the photo feeds around the Stalevariv references.
SAMPLES = [(49811, 800), (48594, 0), (10930, 125), (58529, 425), (58529, 450), (58529, 525), (58529, 550), (58529, 625), (58529, 650)]
IMAGE = re.compile(r'https://photos\.wikimapia\.org/p/(?:\d{2}/){4}\d{2}_big\.jpg')


def external(folder):
    folder = Path(folder).resolve()
    if folder.is_relative_to(ROOT):
        raise ValueError('Choose an archive directory outside the repository')
    return folder


def page_urls(raw):
    yield WALK
    for number in Path(__file__).with_name('places.txt').read_text().split():
        yield WIKI + str(int(number)) + '/ru/'
    for topic, offset in SAMPLES:
        yield FORUM + str(topic) + (f'&start={offset}' if offset else '')
    for topic in TOPICS:
        url = FORUM + str(topic)
        yield url
        page = raw / cache_name(url)
        if page.exists():
            links = html.fromstring(page.read_bytes().decode()).xpath('//a/@href')
            end = max([0] + [int(m[1]) for link in links if f't={topic}' in link
                            and (m := re.search(r'[?&]start=(\d+)', link))])
            for offset in range(25, min(end, 5000) + 1, 25):
                yield url + '&start=' + str(offset)


def cache_name(url):
    return 'walk-2015.html' if url == WALK else re.sub('[^a-z0-9]', '', url)


def image_urls(raw):
    for file in sorted(raw.glob('httpswikimapiaorg*ru')):
        page = html.fromstring(file.read_bytes().decode())
        for href in page.xpath('//a[@data-uploaded]/@href'):
            url = href.replace('http:', 'https:')
            if IMAGE.fullmatch(url):
                yield url


def fill(folder, limit):
    raw = folder / 'raw'
    raw.mkdir(parents=True, exist_ok=True)
    dates = folder / 'dates.json'
    known = json.loads(dates.read_text()) if dates.exists() else {}
    count = 0
    for urls, head in [(page_urls(raw), False), (image_urls(raw), True)]:
        for url in urls:
            dest = raw / cache_name(url)
            if (url in known if head else dest.exists()):
                continue
            # Accept the canonical slug only on the same Wikimapia card.
            # Never fetch the third-party links embedded in forum posts.
            target = url
            for attempt in range(2):
                if count == limit:
                    return
                if count:
                    time.sleep(2)
                count += 1
                print('HEAD' if head else 'GET', target, flush=True)
                result = subprocess.run([
                    'curl', '--disable', '--proto', '=https', '-sS', '--max-time', '20',
                    '--max-filesize', '3000000', '--write-out', '\n%{http_code}\n%{redirect_url}',
                    *(['--head'] if head else []), target
                ], capture_output=True)
                body, _, redirect = result.stdout.rpartition(b'\n')
                body, _, status = body.rpartition(b'\n')
                if (attempt or result.returncode or status not in (b'301', b'302')
                        or not url.startswith(WIKI) or not redirect.startswith(url.encode())):
                    break
                target = redirect.decode()
            if result.returncode or status != b'200':
                print('Skipped HTTP', status.decode(errors='replace'), 'curl', result.returncode)
                if status in (b'403', b'429') or status.startswith(b'5') or result.returncode:
                    return
                continue
            if head:
                stamp = re.search(rb'^last-modified: (.*)$', body, re.I | re.M)
                known[url] = parsedate_to_datetime(stamp[1].decode()).date().isoformat() if stamp else ''
                dates.with_suffix('.tmp').write_text(json.dumps(known, indent=2))
                dates.with_suffix('.tmp').replace(dates)
            else:
                page = html.fromstring(body.decode())
                if not page.xpath('//div[@class="postbody"]|//div[@class="entry-content"]|//meta[@property="place:location:latitude"]'):
                    raise ValueError('Unrecognized page, stopping without caching ' + url)
                dest.write_bytes(body)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=external)
    parser.add_argument('--limit', type=int, choices=range(1, 26), default=10)
    args = parser.parse_args()
    fill(args.folder, args.limit)
