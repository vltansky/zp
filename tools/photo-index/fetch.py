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
SIGHTS = 'https://forum.zabor.zp.ua/viewforum.php?f=115'
FORUM = 'https://forum.zabor.zp.ua/viewtopic.php?t='
WIKI = 'https://wikimapia.org/'
WALK = 'https://vmylenko.com/2015/12/30/11-kilometriv-istoriyi-2/'
TOPICS = [
    31768, 43994, 51110, 52978, 63942, 71683, 72117,
    # Selected from the sights board. Keep the list stable across changes
    # in topic ordering rather than automatically following arbitrary links.
    53821, 58367, 53211, 61599, 56183, 63827, 63727, 63825, 64268, 63008,
    66922, 60740, 59445, 63845, 62522, 52140, 59788,
    # Districts, theatre, bridges and Khortytsia discussed in 2015–2016.
    72286, 64100, 64279, 63672, 63826, 63800, 71029, 65299, 64296, 70750,
    67264, 70991, 72502, 69662, 68385, 72289, 72827, 69573, 64974, 72576,
    # Seasonal photo collections (winter, spring, autumn).
    38567, 41753, 36922,
    # City photography, architecture, industrial sites and public spaces.
    40571, 45586, 47079, 48252, 51491, 51568, 51691, 52696, 52849, 53627,
    54245, 55119, 55818, 57150, 57206, 58413, 63829, 71552, 72091, 72359, 72497,
    # Parks, cinema, children's railway and historical views.
    13524, 27055, 45584, 53210, 64941, 50818, 11352, 36569, 54097, 54100,
    52139, 52493, 55001, 50379, 78135, 74094, 62476, 47640, 64295, 51401,
    # Remaining sights discussions whose dates overlap 2013–2017.
    34370, 40989, 42007, 47351, 47956, 49100, 49314, 49709, 49861, 51595,
    51821, 52350, 52487, 52650, 52859, 52914, 53605, 55064, 56185, 56562,
    57146, 57260, 57968, 58311, 59017, 59507, 59928, 60097, 65842, 69413,
    70183, 73885, 76449, 78091, 78645, 32958, 36029, 50521, 57035, 439,
    40726, 42813, 60065, 41881, 25086,
    # Cited school thread has one page, verified from the forum page counter.
    48594,
]
# The cited university page, the street identification contest around the
# Pravdy 6 reference, and the photo feed around the Stalevariv references.
SAMPLES = [(10930, 125)]
SAMPLES.extend((49811, offset) for offset in range(700, 951, 25))
SAMPLES.extend((58529, offset) for offset in range(250, 901, 25))
IMAGE = re.compile(r'https://photos\.wikimapia\.org/p/(?:\d{2}/){4}\d{2}_big\.jpg')


def external(folder):
    folder = Path(folder).resolve()
    if folder.is_relative_to(ROOT):
        raise ValueError('Choose an archive directory outside the repository')
    return folder


def offsets(file, script, key, number, step):
    # Use the site's own last-page link. Ignore other topics quoted on a page.
    from urllib.parse import parse_qs, urlsplit
    end = 0
    for href in html.fromstring(file.read_text()).xpath('//a/@href'):
        path = urlsplit(href)
        if path.path.split('/')[-1] != script:
            continue
        query = parse_qs(path.query)
        offset = query.get('start', [''])[0]
        if query.get(key) == [str(number)] and offset.isdecimal() and len(offset) <= 5:
            end = max(end, int(offset))
    return range(step, min(end, 5000) + 1, step)


def forum_urls(raw):
    yield SIGHTS
    directory = raw / cache_name(SIGHTS)
    if directory.exists():
        for start in offsets(directory, 'viewforum.php', 'f', 115, 50):
            yield f'{SIGHTS}&start={start}'
    for topic in TOPICS:
        url = FORUM + str(topic)
        yield url
        page = raw / cache_name(url)
        if page.exists():
            for offset in offsets(page, 'viewtopic.php', 't', topic, 25):
                yield url + '&start=' + str(offset)

    for topic, offset in SAMPLES:
        yield FORUM + str(topic) + (f'&start={offset}' if offset else '')


def wiki_urls():
    for number in Path(__file__).with_name('places.txt').read_text().split():
        yield WIKI + str(int(number)) + '/ru/'


def page_urls(raw):
    yield WALK
    yield from wiki_urls()
    yield from forum_urls(raw)


def cache_name(url):
    return 'walk-2015.html' if url == WALK else re.sub('[^a-z0-9]', '', url)


def image_urls(raw):
    for file in sorted(raw.glob('httpswikimapiaorg*ru')):
        page = html.fromstring(file.read_bytes().decode())
        for href in page.xpath('//a[@data-uploaded]/@href'):
            url = href.replace('http:', 'https:')
            if IMAGE.fullmatch(url):
                yield url


def fill(folder, limit, source='all'):
    raw = folder / 'raw'
    raw.mkdir(parents=True, exist_ok=True)
    dates = folder / 'dates.json'
    known = json.loads(dates.read_text()) if dates.exists() else {}
    count = 0
    # A slow card should not prevent resuming the forum or dating cached images.
    batches = []
    if source == 'all':
        batches.append((page_urls(raw), False))
    elif source == 'forum':
        batches.append((forum_urls(raw), False))
    elif source == 'cards':
        batches.append((wiki_urls(), False))
    if source in ('all', 'dates'):
        batches.append((image_urls(raw), True))
    for urls, head in batches:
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
                    'curl', '--disable', '--proto', '=https', '-sS', '--max-time', '60',
                    '--max-filesize', '3000000', '--write-out', '\n%{http_code}\n%{redirect_url}',
                    *(['--head'] if head else []), target
                ], capture_output=True)
                body, _, redirect = result.stdout.rpartition(b'\n')
                body, _, status = body.rpartition(b'\n')
                # Some cards have a Ukrainian title only. Keep the same host,
                # numeric id, one-hop budget and cache key for both locales.
                prefixes = (url.encode(), url.replace('/ru/', '/uk/').encode())
                if (attempt or result.returncode or status not in (b'301', b'302')
                        or not url.startswith(WIKI) or not redirect.startswith(prefixes)):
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
                if not page.xpath('//div[@class="postbody"]|//a[@class="topictitle"]|//div[@class="entry-content"]|//meta[@property="place:location:latitude"]'):
                    raise ValueError('Unrecognized page, stopping without caching ' + url)
                dest.write_bytes(body)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=external)
    parser.add_argument('--limit', type=int, choices=range(1, 26), default=10)
    parser.add_argument('--source', choices=['all', 'forum', 'cards', 'dates'], default='all')
    args = parser.parse_args()
    fill(args.folder, args.limit, args.source)
