/**
 * SporCentral – Banedata (Bane 1–15, klar til udvidelse op til 20+ baner)
 *
 * Indlæses via <script src="levels.js"></script> uden fetch() eller ES-moduler,
 * så spillet kan åbnes direkte fra harddisken (file://).
 *
 * ASCII-gitter tegnforklaring:
 *   # = Spærret område / mur
 *   . = Jernbanespor
 *   G = Endestation / Godsterminal (mål)
 *   B = Blåt signalfelt (skift spor venstre)
 *   Y = Gult signalfelt (skift spor højre)
 *   M = Sporarbejde (flytbar forhindring)
 *   K = Godsdepot (Bane 4 – åbner jernbanebom med "Læs gods på")
 *   D = Jernbanebom (åbner når gods er læsset)
 *   E = Postpakker (opsamles automatisk – alle skal med)
 *   X = Vand / uden for spor (afsporing – registreres IKKE som spærret spor)
 *   c = Kul-depot (afhentning af Kul med "Læs gods på")
 *   C = Kul-terminal (aflevering af Kul med "Aflæs gods")
 *   t = Container-depot (afhentning af Container med "Læs gods på")
 *   T = Container-terminal (aflevering af Container med "Aflæs gods")
 *
 * Startretning (dir): 0 = Nord, 1 = Øst, 2 = Syd, 3 = Vest
 * Tilladte kategorier (allowedCategories): 'Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'
 *   (valgfrit kan en bane også definere en fuld Blockly `toolboxConfig`).
 */

window.LEVELS = [
  {
    id: 1,
    chapter: 'Kapitel 1: Grundkursus',
    shortName: 'Bane 1',
    title: 'Bane 1 – Hovedstrækningen (Loops)',
    description:
      'Styr lokomotivet hen til den grønne endestation gennem et 90-graders sporskifte. Brug «Gentag indtil [Spor spærret foran?]» for at klare ruten på par.',
    hint: 'Tip: Sæt «Gentag indtil [Spor spærret foran?]» og «Skift spor venstre» inde i en «Gentag 2 gange»-løkke.',
    par: 5,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: [
      'Kør gennem 90-graders sporskiftet til endestationen',
      'Brug loops for at nå målet på maks. 5 blokke',
    ],
    variants: [
      {
        name: 'Standard',
        start: { x: 1, y: 6, dir: 1 },
        grid: [
          '#########',
          '#######G#',
          '#######.#',
          '#######.#',
          '#######.#',
          '#######.#',
          '#.......#',
          '#########',
        ],
      },
    ],
  },
  {
    id: 2,
    chapter: 'Kapitel 1: Grundkursus',
    shortName: 'Bane 2',
    title: 'Bane 2 – Sporsignaler (Hvis/ellers)',
    description:
      'Følg skiltningen mod endestationen: Blå signaler betyder «skift spor venstre», og gule betyder «skift spor højre». Brug «Gentag indtil [Ved endestation?]».',
    hint: 'Tip: Kør 1 felt frem i en «Gentag indtil [Ved endestation?]»-løkke, og reager på blå og gule signalfelter.',
    par: 9,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: [
      'Reagér på blå (venstre) og gule (højre) signalfelter',
      'Stands ved den grønne endestation',
    ],
    variants: [
      {
        name: 'Standard',
        start: { x: 1, y: 6, dir: 1 },
        grid: [
          '#########',
          '##B....B#',
          '##.####.#',
          '#GY#Y..B#',
          '####.####',
          '####.####',
          '#...B####',
          '#########',
        ],
      },
    ],
  },
  {
    id: 3,
    chapter: 'Kapitel 1: Grundkursus',
    shortName: 'Bane 3',
    title: 'Bane 3 – Sporarbejde (Algoritme-test)',
    description:
      'Sporarbejdet flytter sig mellem Variant 1 og Variant 2. Når du trykker «Kør», skal din algoritme lede toget udenom i begge varianter med sporsensorer.',
    hint: 'Tip: Brug «Hvis [Spor spærret foran?]» sammen med «Spor spærret til højre?» eller «til venstre?» for at vælge det frie spor.',
    par: 9,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: [
      'Registrér sporarbejde med sporsensorer',
      'Bestå både Variant 1 og Variant 2 med samme program',
    ],
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 4, dir: 1 },
        ghostObstacle: { x: 3, y: 3 },
        grid: [
          '#########',
          '###.....#',
          '###.###.#',
          '###.###.#',
          '#...###G#',
          '###M###.#',
          '###.###.#',
          '###.....#',
          '#########',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 4, dir: 1 },
        ghostObstacle: { x: 3, y: 5 },
        grid: [
          '#########',
          '###.....#',
          '###.###.#',
          '###M###.#',
          '#...###G#',
          '###.###.#',
          '###.###.#',
          '###.....#',
          '#########',
        ],
      },
    ],
  },
  {
    id: 4,
    chapter: 'Kapitel 1: Grundkursus',
    shortName: 'Bane 4',
    title: 'Bane 4 – Godsdepotet og bommen',
    description:
      'Hent godset på sidesporet med «Læs gods på» for at åbne den røde bom ind til godsterminalen. Sidesporet har forskellig længde i Variant 1 og Variant 2.',
    hint: 'Tip: Brug «Gentag indtil [Ved godsdepot?]», kald «Læs gods på», vend om og kør gennem bommen til endestationen.',
    par: 16,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: [
      'Læs gods på ved godsdepotet i sidesporet',
      'Passér den åbne jernbanebom i begge varianter',
    ],
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 5, dir: 1 },
        grid: [
          '##########',
          '##########',
          '##########',
          '###K######',
          '###.###..#',
          '#.....D.G#',
          '#######..#',
          '##########',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 5, dir: 1 },
        grid: [
          '##########',
          '###K######',
          '###.######',
          '###.######',
          '###.###..#',
          '#.....D.G#',
          '#######..#',
          '##########',
        ],
      },
    ],
  },
  {
    id: 5,
    chapter: 'Kapitel 1: Grundkursus',
    shortName: 'Bane 5',
    title: 'Bane 5 – Broen over vandet',
    description:
      'Saml alle 4 postpakker langs brosporet og nå endestationen uden at afspore i vandet. Saml ét bromønster i «Mine blokke» og gentag 4 gange.',
    hint: 'Tip: Opret en funktion i «Mine blokke» med mønstret: frem, frem, spor højre, frem, spor venstre — og gentag den 4 gange.',
    par: 8,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: [
      'Opsaml alle 4 postpakker langs brosporet',
      'Saml mønstret i «Mine blokke» og nå endestationen uden afsporing',
    ],
    variants: [
      {
        name: 'Standard',
        start: { x: 0, y: 2, dir: 1 },
        grid: [
          'XXXXXXXXXX',
          'XXXXXXXXXX',
          '..EXXXXXXX',
          'XX..EXXXXX',
          'XXXX..EXXX',
          'XXXXXX..EX',
          'XXXXXXXXGX',
          'XXXXXXXXXX',
          'XXXXXXXXXX',
          'XXXXXXXXXX',
        ],
      },
    ],
  },
  {
    id: 6,
    chapter: 'Kapitel 2: Logistik & Sortering',
    shortName: 'Bane 6',
    title: 'Bane 6 – Sorteringsbanegården',
    description:
      'Læs godset på ved depotet og kør frem til T-krydset. I Variant 1 ligger der Kul og i Variant 2 ligger der Containere — brug «Last er [Kul]?» for at vælge den rigtige terminal og aflæsse.',
    hint: 'Tip: Kør frem til depotet, kald «Læs gods på», kør til spærret spor i krydset, og brug «Hvis [Last er Kul?] så / ellers» til at vælge spor.',
    par: 14,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'Variant 1 (Kul)',
        start: { x: 1, y: 4, dir: 1 },
        orders: { coal: 1 },
        grid: [
          '##########',
          '######C###',
          '######.###',
          '######.###',
          '#...c..###',
          '######.###',
          '######.###',
          '######T###',
          '##########',
        ],
      },
      {
        name: 'Variant 2 (Container)',
        start: { x: 1, y: 4, dir: 1 },
        orders: { container: 1 },
        grid: [
          '##########',
          '######C###',
          '######.###',
          '######.###',
          '#...t..###',
          '######.###',
          '######.###',
          '######T###',
          '##########',
        ],
      },
    ],
  },
  {
    id: 7,
    chapter: 'Kapitel 2: Logistik & Sortering',
    shortName: 'Bane 7',
    title: 'Bane 7 – Ringbanen (Tilstande & OG)',
    description:
      'Kør rundt på den lukkede ringbane og aflevér 1 Kul og 1 Container. Depoter og terminaler ligger forskudt, så toget må køre mere end én omgang med «Gentag indtil [Alle ordrer løst?]» og «OG»-betingelser.',
    hint: 'Tip: Brug «Hvis [Last er Tom? OG Ved godsdepot?]» til at læsse på, og «Hvis [(Last er Kul? OG Ved Kul-terminal?) ELLER (Last er Container? OG Ved Container-terminal?)]» til at aflæsse.',
    par: 20,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'Standard',
        start: { x: 1, y: 1, dir: 1 },
        grid: [
          '#########',
          '#...c...#',
          '#.#####.#',
          '#t#####T#',
          '#.#####.#',
          '#...C...#',
          '#########',
        ],
      },
    ],
  },
  {
    id: 8,
    chapter: 'Kapitel 2: Logistik & Sortering',
    shortName: 'Bane 8',
    title: 'Bane 8 – Logistikmesteren',
    description:
      'Kombinér et gentagende sidespors-mønster i «Mine blokke», sortering af både Kul og Containere samt omkørsel udenom sporarbejdet, der flytter sig mellem Variant 1 og Variant 2.',
    hint: 'Tip: Saml én komplet sektion (hent ved sidespor + sortér til Kul-/Container-terminal) i «Mine blokke», kør udenom sporarbejdet med sporsensorer, og kald din funktion igen i sektion 2.',
    par: 34,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 6, y: 4 },
        grid: [
          '##############',
          '##c#C#####t#C#',
          '##.#.#M..#.#.#',
          '#......#.....#',
          '####.#...###.#',
          '####T#######T#',
          '##############',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 6, y: 2 },
        grid: [
          '##############',
          '##t#C#####c#C#',
          '##.#.#...#.#.#',
          '#......#.....#',
          '####.#M..###.#',
          '####T#######T#',
          '##############',
        ],
      },
    ],
  },
  {
    id: 9,
    chapter: 'Kapitel 2: Logistik & Sortering',
    shortName: 'Bane 9',
    title: 'Bane 9 – Dobbeltleveringen',
    description:
      'En kompakt ringbane med sidespor og blindgyde. Lever 2 Kul og 2 Containere over flere omgange. I Variant 2 spærrer sporarbejde den korte genvej, så toget må tage yderbanen.',
    hint: 'Tip: Brug «Gentag indtil [Alle ordrer løst?]» med «Hvis [ikke Spor spærret til højre?] så Skift spor højre» for automatisk at vælge genvejen i Variant 1 og omvejen i Variant 2.',
    par: 22,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring'],
    orders: { coal: 2, container: 2 },
    variants: [
      {
        name: 'Variant 1 (Genvej åben)',
        start: { x: 1, y: 3, dir: 0 },
        ghostObstacle: { x: 5, y: 3 },
        grid: [
          '##########',
          '###.######',
          '#.c.C....#',
          '#.###.##.#',
          '#.T.t....#',
          '######.###',
          '##########',
        ],
      },
      {
        name: 'Variant 2 (Omvej)',
        start: { x: 1, y: 3, dir: 0 },
        grid: [
          '##########',
          '###.######',
          '#.c.C....#',
          '#.###M##.#',
          '#.T.t....#',
          '######.###',
          '##########',
        ],
      },
    ],
  },
  {
    id: 10,
    chapter: 'Kapitel 2: Logistik & Sortering',
    shortName: 'Bane 10',
    title: 'Bane 10 – Blindgyden med gods',
    description:
      'Hovedsporet har 3 parallelle blindgyder: én er tom, og to rummer Kul- og Container-depoter, som bytter plads mellem Variant 1 og Variant 2. Afsøg blindgyderne, vend om og sortér godset korrekt.',
    hint: 'Tip: Kør ind i side-blindgyderne, vend om for enden og aflæs godstypen med «Last er [Kul]?» før du kører mod Kul-terminalen (nord) eller Container-terminalen (syd).',
    par: 28,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 3, dir: 1 },
        grid: [
          '###########',
          '##.#c#t##C#',
          '##.#.#.##.#',
          '#.........#',
          '#########.#',
          '#########T#',
          '###########',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 3, dir: 1 },
        grid: [
          '###########',
          '##.#t#c##C#',
          '##.#.#.##.#',
          '#.........#',
          '#########.#',
          '#########T#',
          '###########',
        ],
      },
    ],
  },
  {
    id: 11,
    chapter: 'Kapitel 3: Effektivitet & Mønstre',
    shortName: 'Bane 11',
    title: 'Bane 11 – Rangerterrænet',
    description:
      'Et 10×10 kam-mønster omgivet af vand, hvor hvert af de 4 identiske sidespor gemmer en postpakke i bunden. Opret en funktion i «Mine blokke» og kald den i en «Gentag 4 gange»-løkke for at klare stramt par.',
    hint: 'Tip: Opret fx «Tøm sidespor» i «Mine blokke» (drej syd, kør 3 frem, vend 180°, kør 3 frem, drej øst, kør 2 frem) og kald den 4 gange.',
    par: 13,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: [
      'Opsaml alle 4 postpakker i de identiske sidespor uden at køre i vandet',
      'Brug en funktion i «Mine blokke» og nå endestationen på maks. 13 blokke',
    ],
    variants: [
      {
        name: 'Standard',
        start: { x: 1, y: 3, dir: 1 },
        grid: [
          'XXXXXXXXXX',
          'XXXXXXXXXX',
          'XXXXXXXXXX',
          'X........G',
          'X.X.X.X.XX',
          'X.X.X.X.XX',
          'XEXEXEXEXX',
          'XXXXXXXXXX',
          'XXXXXXXXXX',
          'XXXXXXXXXX',
        ],
      },
    ],
  },
  {
    id: 12,
    chapter: 'Kapitel 3: Effektivitet & Mønstre',
    shortName: 'Bane 12',
    title: 'Bane 12 – Spiralbanen',
    description:
      'Følg jernbanespiralen ind mod endestationen i centrum, mens toget skiftevis opsamler og afleverer 2 Kul og 2 Containere undervejs ved hjælp af sporsensorer.',
    hint: 'Tip: Brug «Gentag indtil [Ved endestation?]» med «Hvis [Spor spærret foran?] så Skift spor højre», læs på ved depoter og aflæs ved matchende terminaler.',
    par: 18,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: { coal: 2, container: 2 },
    variants: [
      {
        name: 'Standard',
        start: { x: 1, y: 1, dir: 1 },
        grid: [
          '#########',
          '#.c...C.#',
          '#######.#',
          '#...T.#t#',
          '#.###.#.#',
          '#t#G..#.#',
          '#.#####T#',
          '#.C..c..#',
          '#########',
        ],
      },
    ],
  },
  {
    id: 13,
    chapter: 'Kapitel 3: Effektivitet & Mønstre',
    shortName: 'Bane 13',
    title: 'Bane 13 – Godsekspressen',
    description:
      'To parallelle jernbanelinjer forbundet af sporskifter gentages 3 gange. I Variant 2 blokerer sporarbejde et skiftespor, så din funktion i «Mine blokke» må bruge «Hvis [Spor spærret foran?]».',
    hint: 'Tip: Lav en funktion i «Mine blokke» for én sektion: drej syd mod skiftesporet, tjek «Hvis [Spor spærret foran?]» for at vælge næste spor, hent postpakken på sydlinjen og kør retur.',
    par: 21,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: [
      'Opsaml alle 3 postpakker langs sydlinjen og nå endestationen',
      'Kombinér «Mine blokke» med sporsensorer så begge varianter bestås',
    ],
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 2, dir: 1 },
        ghostObstacle: { x: 5, y: 3 },
        grid: [
          '###############',
          '###############',
          '#............G#',
          '#...#...#...###',
          '#.E.#.E.#.E.###',
          '###############',
          '###############',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 2, dir: 1 },
        grid: [
          '###############',
          '###############',
          '#............G#',
          '#...#M..#...###',
          '#.E.#.E.#.E.###',
          '###############',
          '###############',
        ],
      },
    ],
  },
  {
    id: 14,
    chapter: 'Kapitel 3: Effektivitet & Mønstre',
    shortName: 'Bane 14',
    title: 'Bane 14 – Trippel-testen',
    description:
      'Mesterprøve med 3 driftsvarianter: Variant 1 har Kul og åbent nordspor, Variant 2 har Container og åbent nordspor, og Variant 3 har Kul med spærret nordspor, der kræver den sydlige omvej.',
    hint: 'Tip: Brug «Hvis [Last er Kul? OG ikke Spor spærret til venstre?]» i krydset for nordsporet, og kør ellers mod syd — ved Container-terminalen aflæsses Container, mens Kul fortsætter nordpå til Kul-terminalen.',
    par: 24,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'V1: Kul',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 5, y: 2 },
        orders: { coal: 1 },
        grid: [
          '###########',
          '#####....C#',
          '#####.###.#',
          '#..c..###.#',
          '#####.###.#',
          '#####....T#',
          '###########',
        ],
      },
      {
        name: 'V2: Container',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 5, y: 2 },
        orders: { container: 1 },
        grid: [
          '###########',
          '#####....C#',
          '#####.###.#',
          '#..t..###.#',
          '#####.###.#',
          '#####....T#',
          '###########',
        ],
      },
      {
        name: 'V3: Omvej',
        start: { x: 1, y: 3, dir: 1 },
        orders: { coal: 1 },
        grid: [
          '###########',
          '#####....C#',
          '#####M###.#',
          '#..c..###.#',
          '#####.###.#',
          '#####....T#',
          '###########',
        ],
      },
    ],
  },
  {
    id: 15,
    chapter: 'Kapitel 3: Effektivitet & Mønstre',
    shortName: 'Bane 15',
    title: 'Bane 15 – Kontrolcentralens Mesterprøve',
    description:
      'Den ultimative prøve med 3 driftsvarianter: Opsaml postpakker, lever både 1 Kul og 1 Container gennem to identiske godssektioner med «Mine blokke», naviger udenom dynamisk sporarbejde og nå endestationen.',
    hint: 'Tip: Byg én funktion i «Mine blokke» til en komplet godssektion, brug sporsensorer i omkørslen mellem sektionerne, gentag funktionen i sektion 2 og kør i mål ved endestationen.',
    par: 36,
    allowedCategories: ['Bevægelse', 'Sensorer', 'Styring', 'Mine blokke'],
    orders: { coal: 1, container: 1 },
    variants: [
      {
        name: 'Variant 1',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 6, y: 4 },
        grid: [
          '################',
          '##c#C#####t#C###',
          '##.#.#M..#.#.###',
          '#.E....#..E...G#',
          '####.#...###.###',
          '####T#######T###',
          '################',
        ],
      },
      {
        name: 'Variant 2',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 6, y: 2 },
        grid: [
          '################',
          '##t#C#####c#C###',
          '##.#.#...#.#.###',
          '#.E....#..E...G#',
          '####.#M..###.###',
          '####T#######T###',
          '################',
        ],
      },
      {
        name: 'Variant 3',
        start: { x: 1, y: 3, dir: 1 },
        ghostObstacle: { x: 6, y: 4 },
        grid: [
          '################',
          '##t#C#####c#C###',
          '##.#.#M..#.#.###',
          '#.E....#..E...G#',
          '####.#...###.###',
          '####T#######T###',
          '################',
        ],
      },
    ],
  },
];
