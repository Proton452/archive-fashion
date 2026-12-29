"""
Build data/men.json and data/women.json from the partner CSV (My Little Shop / theqcbook).

Usage:  python scripts/build_catalog.py [path/to/my-little-shop-produits.csv]

Output format (compact, ~8k items):
  { "link": "...{id}...", "image": "...{id}...", "end": <index where non-fashion items start>,
    "items": [[name, brand, category, price_cny, item_id, image_id, qc_count, styles_count, (first_styles)], ...] }
  first_styles (only when they aren't 0, 1, 2, 3): numbers of the first 4 styles, for the
  thumbnails on the catalog cards (js/card-styles.js).
Real (QC) photos and styles (official photos of each colour / design, model_images in the CSV)
go to data/qc/<last 2 digits of item_id>.json, loaded only when a visitor opens them:
{ item_id: { g, n, b, c, p, i, q: [urls], m: [n, ...], cv: cover style (COVERS only) } }. Style photos are always
https://img.theqcbook.com/products/<image_id>/<n>.webp?v5, so only the numbers n are kept.
"""
import csv, json, random, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CSV = Path.home() / 'Downloads' / 'my-little-shop-produits (1).csv'

LINK_RE  = re.compile(r'^https://www\.lovegobuy\.com/product\?id=(\d+)&shop_type=weidian&invite_code=500EUROSOFFERED$')
IMAGE_RE = re.compile(r'^https://img\.theqcbook\.com/products/(\d+)\.webp\?v5$')
LINK_TPL  = 'https://www.lovegobuy.com/product?id={id}&shop_type=weidian&invite_code=500EUROSOFFERED'
IMAGE_TPL = 'https://img.theqcbook.com/products/{id}.webp?v5'
# Served from Bunny (copied by scripts/products_to_bunny.py); the pages fall back to IMAGE_TPL
BUNNY_IMAGE_TPL = 'https://photostore.b-cdn.net/products/{id}.webp'
STYLE_RE  = re.compile(r'^https://img\.theqcbook\.com/products/(\d+)/(\d+)\.webp\?v5$')
# Card photo replaced by one of the item's styles (picked by hand): {item_id: style number}
COVERS = {
    '7844468138': 1,   # Nike CBF Jersey Jacket: 2nd style
    '7805985067': 900, # Louis Vuitton Hat: clean photo uploaded by hand (900+ = never a partner style number)
    '7805963105': 900, # Acne Studios Hoodie: black Stockholm 1996 photo uploaded by hand
    '7809055984': 900, # Stone Island Hoodie: grey sweater photo uploaded by hand
}
# Style photo swapped for one uploaded by hand to <CDN>/styles/<image_id>/<new n>.webp (not on
# theqcbook; its key is in scripts/styles_bunny.json): {item_id: {style number: new number}}
STYLE_SWAPS = {
    '7844468138': {1: 2, 2: 9},   # Nike CBF Jersey Jacket: 2nd = black Brazil, 3rd = the black item photo; 1 stays the cover
}
# Whole style list set by hand (styles removed, reordered, or uploaded as 900+): {item_id: [style numbers]}
STYLE_LISTS = {
    '7805963105': [1, 2, 3, 4, 5, 6, 7, 8, 901, 9],   # Acne Studios Hoodie: 1st style removed, old item photo (901) second-to-last
    '7809055984': [901, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],   # Stone Island Hoodie: old item photo (black) first
}

# Partner categories that are duplicates / watch brands → one clean name
WATCH_BRANDS = {
    'rolex', 'cartier', 'tissot', 'omega', 'audemars piguet', 'ap', 'casio', 'patek philippe', 'patek',
    'longines', 'hublot', 'iwc', 'apple watch', 'vacheron constantin', 'breitling', 'richard', 'tudor',
    'e a', 'franck muller', 'chopard', 'bvlgari serpenti', 'gucci', 'panerai', 'blancpain', 'rado',
    'swarovski', 'movado', 'van cleef & arpels', 'jaeger-l', 'lola rose', 'versace', 'hermes',
    'calvin klein', 'dior', 'ulysse nardin', 'vivienne westwood', 'burberry', 'mido', 'chanel',
    'tiffany & co.', 'sevenfriday', 'tag heuer', 'diesel', 'coach',
}
RENAME = {
    'hoodies &sweater': 'Hoodies & Sweats',
    'long sleeves': 'Long Sleeves',
    'shirt': 'Shirts',
    'toys, blocks': 'Toys & Collectibles',
    'home': 'Decor',
    'personal effects': 'Perfume',
}
# Non-fashion items go after all the clothes in the default order
PUSH_TO_END = {
    'Decor', 'Toys & Collectibles', 'Household appliances', 'Books', 'Electronics', 'Speakers',
    'Beauty Tech', 'Headphones', 'Phone Cases',
}


# First cards of each page in a set order, for one season (user, 2026-12-13: after the new CSV the
# shuffle changed, the first 120 went back to their order of before): {season, men: [ids], women: [ids]}
_top = Path(__file__).resolve().parent / 'top_order.json'
TOP = json.loads(_top.read_text(encoding='utf-8')) if _top.exists() else None

# Real photos already copied to Bunny.net by scripts/qc_to_bunny.py: {original address: Bunny address}
_bunny_map = Path(__file__).resolve().parent / 'qc_bunny.json'
BUNNY_QC = json.loads(_bunny_map.read_text(encoding='utf-8')) if _bunny_map.exists() else {}


# Mistakes of the partner's file, fixed at every build: {item id: (name, brand, category)}
ITEM_FIXES = {
    '7806004781': ('Essentials Duffle Bag', 'Essentials', 'Duffels'),   # listed as « Fear of God T-Shirt », it's a bag (user, 2026-12-29)
}


def clean_category(raw):
    key = raw.strip().lower()
    if key in WATCH_BRANDS:
        return 'Watches'
    return RENAME.get(key, raw.strip())


# Item id (Lovegobuy / Weidian id) kept per image id: {image_id: item_id}. The partner's CSV of
# 2026-12-13 gave every item a new Weidian id (same item, other listing number: checked on Weidian),
# which would have lost favourites, recently viewed, shared /#p= links, the Best sellers / Positions
# rows of the Google Sheet, COVERS / STYLE_* above and the football clubs. An item already on the
# site keeps its id; new items take the CSV's. Seeded from data/*.json the first time.
ID_FILE = Path(__file__).resolve().parent / 'item_ids.json'
# Only the items of item_ids.json (user, 2026-12-13): the CSV of 2026-12-13 points every item to
# another Weidian shop ("The QCBook"), the user's shop is "QCBook - Best quality" (ex My Little
# Shop). Its 1,343 new items exist only in The QCBook, so they are left out. False = take new items.
ONLY_KNOWN_ITEMS = False   # 2026-12-15: the CSV BEST-QUALITY-1816413079 is the user's own shop (all 9,224 items), new items taken


def known_ids():
    if ID_FILE.exists():
        return json.loads(ID_FILE.read_text(encoding='utf-8'))
    ids = {}
    for g in ('men', 'women'):
        p = ROOT / 'data' / f'{g}.json'
        if p.exists():
            for i in json.loads(p.read_text(encoding='utf-8'))['items']:
                ids[i[5]] = i[4]
    return ids


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_CSV
    rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))
    out = {'men': [], 'women': []}
    qc_shards = {}
    keep = known_ids()
    left_out = 0
    used = set()

    for r in rows:
        link, image = LINK_RE.match(r['lien_lovegobuy'].strip()), IMAGE_RE.match(r['lien_image'].strip())
        if not link or not image:
            print('skipped (unexpected url):', r['titre'])
            continue
        if ONLY_KNOWN_ITEMS and image.group(1) not in keep:
            left_out += 1
            continue
        item_id = keep.get(image.group(1), link.group(1))
        if item_id in used:
            item_id = link.group(1)
        if item_id in used:
            print('skipped (duplicate item):', r['titre'])
            continue
        used.add(item_id)
        keep[image.group(1)] = item_id
        link = re.match(r'(\d+)', item_id)   # link.group(1) below = the kept id
        gender = {'homme': 'men', 'femme': 'women'}.get(r['genre'].strip().lower())
        if not gender:
            print('skipped (no genre):', r['titre'])
            continue
        qc = [u.strip() for u in r.get('qc_photos', '').split('|') if u.strip().startswith('https://')]
        qc = [BUNNY_QC.get(u, u) for u in qc]   # copies on Bunny (scripts/qc_to_bunny.py)
        styles = []
        for u in r.get('model_images', '').split('|'):
            m = STYLE_RE.match(u.strip())
            if m and m.group(1) == image.group(1):
                styles.append(int(m.group(2)))
        swaps = STYLE_SWAPS.get(link.group(1), {})
        styles = [swaps.get(n, n) for n in styles]
        styles = STYLE_LISTS.get(link.group(1), styles)
        item = [
            r['titre'].strip(),
            r['brand'].strip(),
            clean_category(r['categorie']),
            int(float(r['prix_cny'])),
            link.group(1),
            image.group(1),
            len(qc),
            len(styles),
        ]
        if link.group(1) in ITEM_FIXES:
            item[0], item[1], item[2] = ITEM_FIXES[link.group(1)]
        if styles[:4] != list(range(min(4, len(styles)))):
            item.append(styles[:4])
        out[gender].append(item)
        if qc or styles:
            qc_shards.setdefault(link.group(1)[-2:], {})[link.group(1)] = {
                'g': gender, 'n': item[0], 'b': item[1], 'c': item[2], 'p': item[3], 'i': item[5], 'q': qc,
                **({'m': styles} if styles else {}),
                **({'cv': COVERS[link.group(1)]} if link.group(1) in COVERS else {}),   # cover style (js/photos.js)
            }

    if left_out:
        print(f'{left_out} items left out (not in item_ids.json: other shop)')
    ID_FILE.write_text(json.dumps(keep, separators=(',', ':'), sort_keys=True), encoding='utf-8')
    (ROOT / 'data').mkdir(exist_ok=True)
    for gender, items in out.items():
        rng = random.Random(0xAF2025)
        main_pool = [i for i in items if i[2] not in PUSH_TO_END]
        end_pool  = [i for i in items if i[2] in PUSH_TO_END]
        rng.shuffle(main_pool)
        rng.shuffle(end_pool)
        payload = {'link': LINK_TPL, 'image': BUNNY_IMAGE_TPL, 'end': len(main_pool), 'items': main_pool + end_pool}
        if TOP and TOP.get(gender):   # first cards kept in a set order (js/season.js keepTop)
            payload['top'] = {'season': TOP['season'], 'ids': TOP[gender]}
        covers = {i[4]: COVERS[i[4]] for i in items if i[4] in COVERS}
        if covers:
            payload['covers'] = covers
        path = ROOT / 'data' / f'{gender}.json'
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(f'{gender}: {len(items)} items -> {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)')

    on_bunny = Path(__file__).resolve().parent / 'products_bunny.json'
    on_bunny = set(json.loads(on_bunny.read_text(encoding='utf-8'))) if on_bunny.exists() else set()
    missing = {i[5] for items in out.values() for i in items if i[5] and i[5] not in on_bunny}
    if missing:
        print(f'! {len(missing)} item photos not on Bunny yet (theqcbook meanwhile): run python scripts/products_to_bunny.py')

    qc_dir = ROOT / 'data' / 'qc'
    shutil.rmtree(qc_dir, ignore_errors=True)
    qc_dir.mkdir()
    for shard, entries in qc_shards.items():
        (qc_dir / f'{shard}.json').write_text(json.dumps(entries, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    sizes = [f.stat().st_size for f in qc_dir.iterdir()]
    print(f'real photos / styles: {sum(len(e) for e in qc_shards.values())} items in {len(sizes)} files '
          f'(largest {max(sizes) // 1024} KB) -> data/qc/')

    # Football tab: club / league of each jersey (style names fetched from Weidian, new items only)
    try:
        subprocess.run(['node', str(ROOT / 'scripts' / 'jersey_skus.js')], check=True)
    except (OSError, subprocess.CalledProcessError) as e:
        print('! football teams not updated (run node scripts/jersey_skus.js):', e)


if __name__ == '__main__':
    main()
