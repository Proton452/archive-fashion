/* Product names in the visitor's language: only the kind of item is translated, the brand stays
   ("Ralph Lauren Sweater" → "Pull Ralph Lauren" in French, "Ralph Lauren Pullover" in German). Asked by
   the user: "sweater", "pants", "long sleeves" mean nothing to many visitors.
   Names are "Brand + kind" (data/*.json: name, brand). Only the ~55 most common, unambiguous kinds are
   listed (≈ 80% of the catalog); anything else (model names like "Dunk Low", rare or unclear words such
   as "hat", "suit") stays as it is. Romance languages and Arabic put the kind first, German and Dutch
   after the brand. English: unchanged. */
(function () {
  const LANGS = ['fr', 'es', 'pt', 'de', 'it', 'nl', 'ar'];
  const KIND_FIRST = { fr: 1, es: 1, pt: 1, it: 1, ar: 1 };
  //                      fr                         es                            pt                          de                    it                           nl                    ar
  // "Hoodie" in the data also names crew-neck sweatshirts (no hood, e.g. item 7806064757): translated with
  // the neutral word for sweatshirt, right either way (user)
  const D = {
    't-shirt':          ['T-shirt',                 'Camiseta',                   'Camiseta',                 'T-Shirt',            'T-shirt',                   'T-shirt',            'تيشيرت'],
    'hoodie': ['Sweat', 'Sudadera', 'Moletom', 'Sweatshirt', 'Felpa', 'Sweater', 'سويت شيرت'],
    'zipper hoodie': ['Sweat zippé', 'Sudadera con cremallera', 'Moletom com zíper', 'Sweatjacke', 'Felpa con zip', 'Sweatvest', 'سويت شيرت بسحاب'],
    'shorts':           ['Short',                   'Pantalón corto',             'Bermuda',                  'Shorts',             'Pantaloncini',              'Korte broek',        'شورت'],
    'set':              ['Ensemble',                'Conjunto',                   'Conjunto',                 'Set',                'Completo',                  'Set',                'طقم'],
    'tracksuit':        ['Survêtement',             'Chándal',                    'Agasalho',                 'Trainingsanzug',     'Tuta',                      'Trainingspak',       'بدلة رياضية'],
    'jersey':           ['Maillot',                 'Camiseta de fútbol',         'Camisa de futebol',        'Trikot',             'Maglia',                    'Voetbalshirt',       'قميص كرة قدم'],
    'pants':            ['Pantalon',                'Pantalón',                   'Calça',                    'Hose',               'Pantaloni',                 'Broek',              'بنطال'],
    'sweatpants':       ['Jogging',                 'Pantalón de chándal',        'Calça de moletom',         'Jogginghose',        'Pantaloni della tuta',      'Joggingbroek',       'بنطال رياضي'],
    'jeans':            ['Jean',                    'Vaqueros',                   'Calça jeans',              'Jeans',              'Jeans',                     'Jeans',              'جينز'],
    'dress':            ['Robe',                    'Vestido',                    'Vestido',                  'Kleid',              'Vestito',                   'Jurk',               'فستان'],
    'short skirt':      ['Jupe courte',             'Falda corta',                'Saia curta',               'Kurzer Rock',        'Gonna corta',               'Korte rok',          'تنورة قصيرة'],
    'shirt':            ['Chemise',                 'Camisa',                     'Camisa',                   'Hemd',               'Camicia',                   'Overhemd',           'قميص'],
    'long sleeves':     ['Longsleeve', 'Camiseta de manga larga',    'Camiseta manga longa',     'Longsleeve',         'Maglia a maniche lunghe',   'Longsleeve',         'تيشيرت بأكمام طويلة'],
    'polo':             ['Polo',                    'Polo',                       'Polo',                     'Poloshirt',          'Polo',                      'Polo',               'بولو'],
    'sweater':          ['Pull',                    'Suéter',                     'Suéter',                   'Pullover',           'Maglione',                  'Trui',               'كنزة'],
    'jacket':           ['Veste',                   'Chaqueta',                   'Jaqueta',                  'Jacke',              'Giacca',                    'Jas',                'جاكيت'],
    'down jacket':      ['Doudoune',                'Plumífero',                  'Jaqueta acolchoada',       'Daunenjacke',        'Piumino',                   'Donsjas',            'جاكيت منفوخ'],
    'puffer jacket':    ['Doudoune',                'Plumífero',                  'Jaqueta acolchoada',       'Pufferjacke',        'Piumino',                   'Pufferjas',          'جاكيت منفوخ'],
    'quilted jacket':   ['Veste matelassée',        'Chaqueta acolchada',         'Jaqueta matelassê',        'Steppjacke',         'Giacca trapuntata',         'Gewatteerde jas',    'جاكيت مبطن'],
    'coat':             ['Manteau',                 'Abrigo',                     'Casaco',                   'Mantel',             'Cappotto',                  'Jas',                'معطف'],
    'underwear':        ['Sous-vêtement',           'Ropa interior',              'Roupa íntima',             'Unterwäsche',        'Intimo',                    'Ondergoed',          'ملابس داخلية'],
    'socks':            ['Chaussettes',             'Calcetines',                 'Meias',                    'Socken',             'Calzini',                   'Sokken',             'جوارب'],
    'scarf':            ['Écharpe',                 'Bufanda',                    'Cachecol',                 'Schal',              'Sciarpa',                   'Sjaal',              'وشاح'],
    'knitted hat':      ['Bonnet',                  'Gorro de punto',             'Gorro de tricô',           'Strickmütze',        'Berretto',                  'Muts',               'قبعة صوف'],
    'cap':              ['Casquette',               'Gorra',                      'Boné',                     'Cap',                'Cappellino',                'Pet',                'كاب'],
    'tie':              ['Cravate',                 'Corbata',                    'Gravata',                  'Krawatte',           'Cravatta',                  'Stropdas',           'ربطة عنق'],
    'belt':             ['Ceinture',                'Cinturón',                   'Cinto',                    'Gürtel',             'Cintura',                   'Riem',               'حزام'],
    'watch':            ['Montre',                  'Reloj',                      'Relógio',                  'Uhr',                'Orologio',                  'Horloge',            'ساعة'],
    'watch box':        ['Boîte à montres',         'Caja de relojes',            'Caixa de relógios',        'Uhrenbox',           'Scatola per orologi',       'Horlogedoos',        'علبة ساعات'],
    'sunglasses':       ['Lunettes de soleil',      'Gafas de sol',               'Óculos de sol',            'Sonnenbrille',       'Occhiali da sole',          'Zonnebril',          'نظارة شمسية'],
    'glasses':          ['Lunettes',                'Gafas',                      'Óculos',                   'Brille',             'Occhiali',                  'Bril',               'نظارة'],
    'bag':              ['Sac',                     'Bolso',                      'Bolsa',                    'Tasche',             'Borsa',                     'Tas',                'حقيبة'],
    'handbag':          ['Sac à main',              'Bolso de mano',              'Bolsa de mão',             'Handtasche',         'Borsa a mano',              'Handtas',            'حقيبة يد'],
    'crossbody bag':    ['Sac bandoulière',         'Bandolera',                  'Bolsa transversal',        'Umhängetasche',      'Borsa a tracolla',          'Crossbody tas',      'حقيبة كروس'],
    'tote bag':         ['Sac cabas',               'Bolso tote',                 'Bolsa tote',               'Tote Bag',           'Borsa tote',                'Tote tas',           'حقيبة توت'],
    'duffle bag':       ['Sac de voyage',           'Bolsa de viaje',             'Bolsa de viagem',          'Reisetasche',        'Borsone',                   'Reistas',            'حقيبة سفر'],
    'backpack':         ['Sac à dos',               'Mochila',                    'Mochila',                  'Rucksack',           'Zaino',                     'Rugzak',             'حقيبة ظهر'],
    'wallet':           ['Portefeuille',            'Cartera',                    'Carteira',                 'Geldbörse',          'Portafoglio',               'Portemonnee',        'محفظة'],
    'phone case':       ['Coque de téléphone',      'Funda de móvil',             'Capa de celular',          'Handyhülle',         'Cover per telefono',        'Telefoonhoesje',     'جراب هاتف'],
    'perfume':          ['Parfum',                  'Perfume',                    'Perfume',                  'Parfüm',             'Profumo',                   'Parfum',             'عطر'],
    'bracelet':         ['Bracelet',                'Pulsera',                    'Pulseira',                 'Armband',            'Bracciale',                 'Armband',            'سوار'],
    'bangle':           ['Bracelet jonc',           'Brazalete',                  'Bracelete',                'Armreif',            'Bracciale rigido',          'Armband',            'سوار'],
    'necklace':         ['Collier',                 'Collar',                     'Colar',                    'Halskette',          'Collana',                   'Ketting',            'قلادة'],
    'ring':             ['Bague',                   'Anillo',                     'Anel',                     'Ring',               'Anello',                    'Ring',               'خاتم'],
    'earrings':         ["Boucles d'oreilles",      'Pendientes',                 'Brincos',                  'Ohrringe',           'Orecchini',                 'Oorbellen',          'أقراط'],
    'jewelry':          ['Bijou',                   'Joya',                       'Joia',                     'Schmuck',            'Gioiello',                  'Sieraad',            'مجوهرات'],
    'headband':         ['Bandeau',                 'Diadema',                    'Faixa de cabelo',          'Stirnband',          'Fascia per capelli',        'Haarband',           'عصابة رأس'],
    'headphones':       ['Casque audio',            'Auriculares',                'Fones de ouvido',          'Kopfhörer',          'Cuffie',                    'Koptelefoon',        'سماعات'],
    'decor':            ['Déco',                    'Decoración',                 'Decoração',                'Deko',               'Decorazione',               'Decoratie',          'ديكور'],
    'sneakers':         ['Baskets',                 'Zapatillas',                 'Tênis',                    'Sneaker',            'Sneakers',                  'Sneakers',           'سنيكرز'],
    'sneaker':          ['Baskets',                 'Zapatillas',                 'Tênis',                    'Sneaker',            'Sneakers',                  'Sneakers',           'سنيكرز'],
    'leather sneakers': ['Baskets en cuir',         'Zapatillas de piel',         'Tênis de couro',           'Ledersneaker',       'Sneakers in pelle',         'Leren sneakers',     'سنيكرز جلد'],
    'running sneakers': ['Baskets de running',      'Zapatillas de running',      'Tênis de corrida',         'Laufschuhe',         'Scarpe da running',         'Hardloopschoenen',   'حذاء جري'],
    'low-top sneakers': ['Baskets basses',          'Zapatillas bajas',           'Tênis cano baixo',         'Low-Top Sneaker',    'Sneakers basse',            'Lage sneakers',      'سنيكرز منخفض'],
    'high heel':        ['Escarpins',               'Tacones',                    'Salto alto',               'High Heels',         'Décolleté',                 'Pumps',              'كعب عالي'],
    'slide':            ['Claquettes',              'Chanclas',                   'Chinelo',                  'Slides',             'Ciabatte',                  'Slippers',           'شبشب'],
    'slipper':          ['Mules',                   'Pantuflas',                  'Chinelo',                  'Pantoletten',        'Ciabatte',                  'Slippers',           'شبشب'],
  };
  D['long sleeve'] = D['long sleeves']; D['zip hoodie'] = D['zipper hoodie']; D['hoodies'] = D['hoodie'];
  Object.assign(D, {
    'boots':        ['Bottes',          'Botas',               'Botas',            'Stiefel',      'Stivali',               'Laarzen',       'حذاء بوت'],
    'beanie':       ['Bonnet',          'Gorro',               'Gorro',            'Mütze',        'Berretto',              'Muts',          'قبعة صوف'],
    'gloves':       ['Gants',           'Guantes',             'Luvas',            'Handschuhe',   'Guanti',                'Handschoenen',  'قفازات'],
    'swim shorts':  ['Short de bain',   'Bañador',             'Bermuda de banho', 'Badeshorts',   'Costume da bagno',      'Zwembroek',     'شورت سباحة'],
    'sandals':      ['Sandales',        'Sandalias',           'Sandálias',        'Sandalen',     'Sandali',               'Sandalen',      'صندل'],
    'loafers':      ['Mocassins',       'Mocasines',           'Mocassins',        'Loafer',       'Mocassini',             'Loafers',       'حذاء لوفر'],
    'pillow':       ['Coussin',         'Cojín',               'Almofada',         'Kissen',       'Cuscino',               'Kussen',        'وسادة'],
    'blanket':      ['Plaid',           'Manta',               'Manta',            'Decke',        'Coperta',               'Deken',         'بطانية'],
    'windbreaker':  ['Coupe-vent',      'Cortavientos',        'Corta-vento',      'Windbreaker',  'Giacca a vento',        'Windjack',      'جاكيت واقي من الرياح'],
  });
  // window.NAMES_PLUS (set by /mockup1): kinds still left in English, checked on the photos (user, 2026-12-27).
  // "Suit" is a 2-piece set nearly every time (hoodie + pants, tee + shorts); "Knitted Hat" a beanie; plain "Hat"
  // mixes caps and beanies, so it stays as it is; model names (Trainer, Dunk Low…) too
  if (window.NAMES_PLUS) Object.assign(D, {
    'suit':            D['set'],
    'knitted hat':     D['beanie'],
    'puffers':         D['down jacket'],
    'warm':            D['down jacket'],
    'cardigan':        ['Cardigan',                  'Cárdigan',                'Cardigã',            'Strickjacke',     'Cardigan',             'Vest',          'كارديغان'],
    'eyeglasses':      ['Lunettes',                  'Gafas',                   'Óculos',             'Brille',          'Occhiali',             'Bril',          'نظارات'],
    'track pants':     ['Pantalon de survêtement',   'Pantalón de chándal',     'Calça de agasalho',  'Trainingshose',   'Pantaloni della tuta', 'Trainingsbroek', 'بنطال رياضي'],
    'shoulder bag':    ['Sac bandoulière',           'Bolso de hombro',         'Bolsa de ombro',     'Schultertasche',  'Borsa a spalla',       'Schoudertas',   'حقيبة كتف'],
    'accessory':       ['Accessoire',                'Accesorio',               'Acessório',          'Accessoire',      'Accessorio',           'Accessoire',    'إكسسوار'],
    'hair styler':     ['Lisseur',                   'Plancha de pelo',         'Chapinha',           'Haarglätter',     'Piastra per capelli',  'Stijltang',     'مكواة شعر'],
    'mat':             ['Tapis',                     'Alfombra',                'Tapete',             'Teppich',         'Tappeto',              'Mat',           'سجادة'],
    'figurine':        ['Figurine',                  'Figura',                  'Figura',             'Figur',           'Figura',               'Beeldje',       'مجسم'],
    'luggage':         ['Valise',                    'Maleta',                  'Mala de viagem',     'Koffer',          'Valigia',              'Koffer',        'حقيبة سفر'],
    'building blocks': ['Jeu de construction',       'Bloques de construcción', 'Blocos de montar',   'Bausteine',       'Mattoncini',           'Bouwstenen',    'مكعبات بناء'],
  });
  // "Vest": a padded sleeveless jacket among coats (Moncler, TNF), a tank top elsewhere (Alo)
  const VEST_PUFFER = ['Doudoune sans manches', 'Chaleco acolchado', 'Colete acolchoado', 'Steppweste', 'Gilet imbottito', 'Bodywarmer', 'سترة بدون أكمام'];
  const VEST_TOP    = ['Débardeur', 'Camiseta de tirantes', 'Regata', 'Tanktop', 'Canotta', 'Tanktop', 'قميص بدون أكمام'];

  // name, brand, category from the data; fmt: the page's formatName (capitalises the brand like before)
  window.localName = function (name, brand, cat, fmt) {
    const lang = (window.I18N && I18N.lang) || 'en';
    const li = LANGS.indexOf(lang);
    const plain = fmt ? fmt(name) : name;
    if (li < 0 || !name || !brand) return plain;
    const n = name.trim(), b = brand.trim();
    if (n.length <= b.length || n.slice(0, b.length).toLowerCase() !== b.toLowerCase()) return plain;
    const kind = n.slice(b.length).trim().toLowerCase();
    const row = kind === 'vest' ? (/coat|puffer/i.test(cat || '') ? VEST_PUFFER : VEST_TOP) : D[kind];
    if (!row) return plain;
    const br = fmt ? fmt(n.slice(0, b.length)) : n.slice(0, b.length);
    return KIND_FIRST[lang] ? row[li] + ' ' + br : br + ' ' + row[li];
  };
})();
