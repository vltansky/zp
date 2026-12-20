"""Record reproducible source coverage without publishing cached HTML."""
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
import re
from urllib.parse import parse_qs, urlsplit

from lxml import html

from fetch import FORUM, ROOT, SIGHTS, TOPICS, WIKI, cache_name, page_urls


def directory(raw):
    """The board lists discussions, not verified photographs. Filter by years."""
    found = {}
    for file in sorted(raw.glob(cache_name(SIGHTS) + '*')):
        page = html.fromstring(file.read_text())
        for a in page.xpath('//a[@class="topictitle" and @href]'):
            path = urlsplit(a.get('href'))
            query = parse_qs(path.query)
            topic = query.get('t', [''])[0]
            if (path.path.split('/')[-1] != 'viewtopic.php' or not topic.isdecimal()
                    or query.get('f') != ['115']):
                continue
            start = re.search(r'\b(20\d\d)\b', a.get('title', ''))
            details = a.xpath('ancestor::tr[1]//p[@class="topicdetails"]')
            end = re.search(r'\b(20\d\d)\b', details[2].text_content()) if len(details) > 2 else None
            if not start or int(start[1]) > 2017 or (end and int(end[1]) < 2013):
                continue
            title = ' '.join(a.text_content().split())
            found[int(topic)] = (title, start[1], end[1] if end else '')
    return found


def wiki_title(page):
    """Unescaped quotes in og:title can truncate names like Кафе "Проспект"."""
    title = page.xpath('string(//meta[@property="og:title"]/@content)').strip()
    full = page.xpath('string(//title)').strip()
    if not title or (full.startswith(title + ' "') and not title.endswith(' - Wikimapia')):
        return full
    return title


def wiki_inventory(folder, rows):
    """Record named neighbours as leads, never as verified camera locations."""
    sources = defaultdict(set)
    names = {}
    cached = {}
    counts = Counter(row[1] for row in rows if row[0] == 'Wikimapia'
                     and row[5].startswith(('2015-', '2016-')))
    for file in sorted((folder / 'raw').glob('httpswikimapiaorg*ru')):
        match = re.fullmatch(r'httpswikimapiaorg([0-9]+)ru', file.name)
        if not match:
            continue
        card = match[1]
        page = html.fromstring(file.read_text())
        cached[card] = wiki_title(page)
        for link in page.xpath('//a[@href]'):
            target = re.match(r'https?://wikimapia[.]org/([1-9][0-9]{0,9})/ru/', link.get('href'))
            title = ' '.join(link.text_content().split())
            if not target or target[1] == card or not title:
                continue
            sources[target[1]].add(card)
            names.setdefault(target[1], title)
    with (folder / 'wikimapia.csv').open('w', encoding='utf-8', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['id', 'url', 'title', 'status', 'records_2015_2016', 'referring_cards'])
        for card in sorted(cached.keys() | sources.keys(), key=int):
            name = ' '.join((cached.get(card) or names.get(card, '')).split())
            if name.startswith(('=', '-', '+', '@')):
                name = "'" + name
            writer.writerow([card, WIKI + card + '/ru/', name, 'cached' if card in cached else 'candidate',
                             counts[card] if card in cached else '', ' '.join(sorted(sources[card], key=int))])


def summarize(folder, rows):
    raw = folder / 'raw'
    topics = directory(raw)
    cached = defaultdict(set)
    requested = defaultdict(set)
    missing = []
    inputs = {}
    for url in page_urls(raw):
        file = raw / cache_name(url)
        query = parse_qs(urlsplit(url).query)
        if url.startswith(FORUM):
            number, offset = int(query['t'][0]), int(query.get('start', [0])[0])
            requested[number].add(offset)
            if file.exists():
                cached[number].add(offset)
        if not file.exists():
            missing.append(url)
    for file in sorted(raw.iterdir()):
        if file.is_file() and (file.name.startswith(('httpsforumzaborzpua', 'httpswikimapiaorg'))
                               or file.name == 'walk-2015.html'):
            inputs[file.name] = sha256(file.read_bytes()).hexdigest()
    all_years = Counter()
    period = Counter()
    for source, topic, title, _, _, stamp, *_ in rows:
        if source != 'ZaBor':
            continue
        key = int(topic)
        topics.setdefault(key, (title, '', ''))
        all_years[key] += 1
        if stamp.startswith(('2015-', '2016-')):
            period[key] += 1
    for key in requested:
        topics.setdefault(key, ('', '', ''))
    with (folder / 'topics.csv').open('w', encoding='utf-8', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['topic', 'url', 'title', 'opened_year', 'last_post_year',
                         'scope', 'cached_pages', 'planned_pages', 'records_2013_2017', 'records_2015_2016'])
        for key, (title, start, end) in sorted(topics.items()):
            if title.startswith(('=', '-', '+', '@')):
                title = "'" + title
            scope = 'all' if key in TOPICS else 'sample' if key in requested else 'candidate'
            writer.writerow([key, FORUM + str(key), title, start, end, scope, len(cached[key]),
                             len(requested[key]), all_years[key], period[key]])
    code = sorted((ROOT / 'tools/photo-index').glob('*.py'))
    refs = [ROOT / 'data/city.json', ROOT / 'tools/photo-index/places.txt',
            *sorted((ROOT / 'docs/places').glob('*.md'))]
    wiki_inventory(folder, rows)
    outputs = ['matched.csv', 'matched-2015-2016.csv', 'topics.csv', 'wikimapia.csv']
    manifest = {
        'missing_pages': missing,
        # An archived card can still have undated photos absent from the period slice.
        'undated_images': sorted({row[4] for row in rows
                                  if row[0] == 'Wikimapia' and row[6] == 'upload age'}),
        'cache_sha256': inputs,
        'dates_sha256': sha256((folder / 'dates.json').read_bytes()).hexdigest()
                        if (folder / 'dates.json').exists() else None,
        'project_sha256': {str(f.relative_to(ROOT)): sha256(f.read_bytes()).hexdigest() for f in code + refs},
        'output_sha256': {name: sha256((folder / name).read_bytes()).hexdigest() for name in outputs},
    }
    (folder / 'manifest.json').write_text(json.dumps(manifest, indent=2, sort_keys=True) + '\n')
    print('Forum pages', sum(map(len, cached.values())), 'topics with references', len(all_years),
          'missing planned pages', len(missing))
