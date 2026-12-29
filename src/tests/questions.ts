// A_removed.pdf. Keep local numbering, including repeated tasks in separate sets.
// Unnumbered screenshots use their page and position from left to right.
function q(page: number, ref: number | string, prompt: string, key: string | string[],
           distractors: string[], figure?: number, note?: string) {
  const correct = Array.isArray(key) ? key : [key];
  return { page, ref: String(ref), prompt, correct, options: [...correct, ...distractors], figure, note };
}

export type TestQuestion = ReturnType<typeof q>;

const skin = 'Какой нерв иннервирует отмеченную область кожи непосредственно или через свои ветви?';
const muscle = 'Какой нерв иннервирует отмеченную стрелкой мышцу предплечья?';
const elbow = 'В какой борозде проходит отмеченная артерия?';
const nerve = 'Какой нерв обозначен стрелкой?';
const thigh = 'Какой нерв иннервирует кожу отмеченной поверхности бедра?';
const lumbar = 'Какой из этих нервов относится к ветвям поясничного сплетения?';
const sacral = 'Какой из этих нервов относится к ветвям крестцового сплетения?';
const infra = 'Какой из этих нервов выходит через foramen infrapiriforme?';
const xray = 'Какая артерия отмечена на рентгенограмме?';
const origin = 'Продолжением какой артерии является сосуд, отмеченный на рентгенограмме?';
const arch = 'Какая ветвь a. dorsalis pedis участвует в образовании подошвенной дуги?';
const vein = 'Какая из этих вен нижней конечности поверхностная?';
const nodes = 'Какие лимфатические узлы обозначены стрелкой?';
const chest = 'Какие группы лимфатических узлов грудной полости относятся к париетальным?';

const armNerves = [
  q(1, 1, 'Ветвь какого нерва иннервирует кожу лучевой стороны предплечья?', 'n. musculocutaneus', ['n. medianus', 'n. radialis', 'n. ulnaris']),
  q(1, 2, 'Какие нервы относятся к коротким ветвям плечевого сплетения?',
    ['n. axillaris', 'n. dorsalis scapulae', 'n. thoracicus longus', 'nn. pectorales medialis et lateralis', 'n. subclavius', 'n. suprascapularis', 'n. subscapularis'],
    ['n. medianus', 'n. musculocutaneus']),
  q(1, 3, 'Какие нервы относятся к длинным ветвям плечевого сплетения?',
    ['n. musculocutaneus', 'n. medianus', 'n. radialis', 'n. ulnaris', 'n. cutaneus brachii medialis', 'n. cutaneus antebrachii medialis'],
    ['n. axillaris', 'n. thoracicus longus', 'n. suprascapularis']),
  q(1, 4, 'Какой нерв отходит от заднего пучка плечевого сплетения?', 'n. radialis', ['n. musculocutaneus', 'n. ulnaris', 'n. cutaneus brachii medialis']),
  q(1, 5, 'Какой нерв отходит от латерального пучка плечевого сплетения?', 'n. musculocutaneus', ['n. axillaris', 'n. radialis', 'n. ulnaris']),
  q(1, 6, 'Какой нерв отходит от медиального пучка плечевого сплетения?', 'n. ulnaris', ['n. musculocutaneus', 'n. radialis', 'n. axillaris']),
  q(1, 7, 'Какой нерв иннервирует задние мышцы предплечья?', 'n. radialis', ['n. medianus', 'n. ulnaris', 'n. musculocutaneus']),
  q(1, 8, 'Ветви какого нерва иннервируют кожу лучевой стороны тыла кисти у основания большого пальца?', 'n. radialis', ['n. medianus', 'n. ulnaris', 'n. axillaris']),
  q(1, 9, 'Какой нерв иннервирует задние мышцы плеча?', 'n. radialis', ['n. axillaris', 'n. musculocutaneus', 'n. medianus']),
  q(1, 10, 'Какая ветвь плечевого сплетения проходит в canalis humeromuscularis?', 'n. radialis', ['n. ulnaris', 'n. medianus', 'n. axillaris']),
  q(1, 11, 'Какой нерв иннервирует переднюю группу мышц плеча?', 'n. musculocutaneus', ['n. ulnaris', 'n. medianus', 'n. axillaris']),
  q(1, 12, 'Ветви какого нерва иннервируют кожу лучевой стороны ладони?', 'n. medianus', ['n. radialis', 'n. ulnaris', 'n. musculocutaneus']),
  q(1, 'рис. 1', skin, 'n. axillaris', ['n. radialis', 'n. musculocutaneus', 'n. medianus'], 55),
  q(1, 'рис. 2', skin, 'n. cutaneus antebrachii medialis', ['n. medianus', 'n. ulnaris', 'n. cutaneus antebrachii lateralis'], 56),
  q(1, 'рис. 3', skin, 'n. musculocutaneus', ['n. ulnaris', 'n. medianus', 'n. cutaneus antebrachii medialis'], 57),
  q(1, 'рис. 4', skin, 'n. medianus', ['n. ulnaris', 'n. radialis', 'n. musculocutaneus'], 58),
  q(1, 'рис. 5', skin, 'n. radialis', ['n. musculocutaneus', 'n. axillaris', 'n. ulnaris'], 59),
  q(2, 'рис. 1', muscle, 'n. medianus', ['n. radialis', 'n. ulnaris', 'n. musculocutaneus'], 99),
  q(2, 'рис. 2', 'Какая мышца обозначена стрелкой?', 'm. flexor digitorum superficialis', ['m. brachioradialis', 'm. extensor digitorum', 'm. biceps brachii'], 100),
  q(2, 'рис. 3', muscle, 'n. ulnaris', ['n. medianus', 'n. radialis', 'n. musculocutaneus'], 101),
  q(2, 'рис. 4', muscle, 'n. medianus', ['n. ulnaris', 'n. radialis', 'n. musculocutaneus'], 102,
    'Ключ на снимке обрезан. Ответ восстановлен по рисунку и иннервации сгибателей предплечья.'),
];

const armVessels = [
  q(3, 1, 'Какая ветвь a. axillaris отходит в trigonum clavipectorale?', 'a. thoracica superior', ['a. thoracica lateralis', 'a. subscapularis', 'a. circumflexa humeri posterior']),
  q(3, 2, 'Какая из этих артерий является ветвью a. radialis?', 'a. metacarpea dorsalis I', ['a. interossea communis', 'a. collateralis radialis', 'a. recurrens ulnaris']),
  q(3, 3, 'С какой артерией анастомозирует a. collateralis ulnaris superior?', 'a. recurrens ulnaris posterior', ['a. recurrens ulnaris anterior', 'a. recurrens radialis', 'a. interossea recurrens']),
  q(3, 4, 'В какую вену впадает v. basilica по описанию Привеса?', 'v. brachialis', ['v. cephalica', 'v. radialis', 'v. subclavia']),
  q(3, 5, elbow, 'sulcus ulnaris', ['sulcus radialis', 'sulcus bicipitalis lateralis', 'sulcus medianus'], 170),
  q(3, 6, 'От какой артерии отходит a. interossea communis?', 'a. ulnaris', ['a. radialis', 'a. brachialis', 'a. profunda brachii']),
  q(3, 7, 'Где проходит отмеченная артерия?', 'canalis humeromuscularis', ['sulcus bicipitalis lateralis', 'foramen quadrilaterum'], 171),
  q(3, 8, 'От какого образования отходят aa. metacarpeae dorsales II–IV?', 'rete carpi dorsale', ['arcus palmaris profundus', 'arcus palmaris superficialis', 'rete carpi palmare']),
  q(3, 9, 'От какого образования отходят aa. metacarpeae palmares II–IV?', 'arcus palmaris profundus', ['arcus palmaris superficialis', 'rete carpi palmare', 'rete carpi dorsale']),
  q(3, 10, 'Какая ветвь a. axillaris отходит в trigonum subpectorale?', 'a. subscapularis', ['a. thoracica superior', 'a. thoracoacromialis', 'a. thoracica lateralis']),
  q(3, 11, 'От какой артерии отходит a. collateralis media?', 'a. profunda brachii', ['a. radialis', 'a. ulnaris', 'a. axillaris']),
  q(3, 12, 'Какая артерия проходит через foramen quadrilaterum?', 'a. circumflexa humeri posterior', ['a. circumflexa humeri anterior', 'a. circumflexa scapulae', 'a. thoracodorsalis']),
  q(3, 13, 'Какие вены верхней конечности являются поверхностными?', ['v. basilica', 'v. cephalica'], ['v. brachialis', 'v. radialis', 'v. ulnaris']),
  q(3, 14, 'С какой артерией анастомозирует a. collateralis ulnaris inferior?', 'a. recurrens ulnaris anterior', ['a. recurrens ulnaris posterior', 'a. recurrens radialis', 'a. interossea recurrens']),
  q(3, 15, 'Из каких вен кровь поступает непосредственно в v. axillaris?', ['v. cephalica', 'vv. brachiales'], ['vv. radiales', 'vv. ulnares', 'v. mediana cubiti']),
  q(3, 16, 'Какая ветвь a. axillaris отходит в trigonum clavipectorale?', 'a. thoracoacromialis', ['a. thoracica lateralis', 'a. circumflexa humeri anterior', 'a. subscapularis']),
  q(3, 17, 'Какая вена проходит в sulcus bicipitalis lateralis?', 'v. cephalica', ['v. basilica', 'v. axillaris', 'v. mediana cubiti']),
  q(3, 18, 'С какой артерией анастомозирует a. collateralis media?', 'a. interossea recurrens', ['a. recurrens radialis', 'a. recurrens ulnaris anterior', 'a. recurrens ulnaris posterior']),
  q(4, 19, 'Где проходит отмеченная артерия?', 'sulcus bicipitalis medialis', ['canalis humeromuscularis', 'sulcus medianus'], 213),
  q(4, 20, 'Какая артерия проходит через foramen trilaterum?', 'a. circumflexa scapulae', ['a. circumflexa humeri posterior', 'a. circumflexa humeri anterior', 'a. thoracica lateralis']),
  q(4, 21, elbow, 'sulcus radialis', ['sulcus ulnaris', 'sulcus bicipitalis medialis'], 214),
  q(4, 22, 'Какая ветвь a. axillaris отходит в trigonum pectorale?', 'a. thoracica lateralis', ['a. thoracica superior', 'a. thoracoacromialis', 'a. subscapularis']),
  q(4, 23, 'Какие артерии отходят от отмеченной структуры?', 'aa. digitales palmares communes', ['aa. metacarpeae palmares', 'aa. metacarpeae dorsales'], 215),
  q(4, 24, 'Где проходит a. profunda brachii?', 'canalis humeromuscularis', ['foramen quadrilaterum', 'sulcus bicipitalis lateralis', 'canalis carpi']),
  q(5, 25, 'Как называется отмеченное сосудистое образование?', 'arcus palmaris superficialis', ['rete carpi dorsale', 'rete carpi palmare', 'arcus palmaris profundus'], 233),
  q(5, 26, 'От какой артерии отходит a. collateralis ulnaris superior?', 'a. brachialis', ['a. profunda brachii', 'a. ulnaris', 'a. radialis']),
  q(5, 27, 'Через какое отверстие проходит отмеченная артерия?', 'foramen quadrilaterum', ['foramen trilaterum', 'foramen suprascapulare'], 234),
  q(5, 28, 'Какая артерия отмечена стрелкой?', 'a. subscapularis', ['a. thoracica superior', 'a. brachialis', 'a. thoracoacromialis'], 235),
];

const legNerves = [
  q(5, 1, nerve, 'n. peroneus communis', ['n. tibialis', 'n. femoralis', 'n. saphenus'], 236),
  q(5, 2, sacral, 'n. ischiadicus', ['n. femoralis', 'n. obturatorius', 'n. ilioinguinalis']),
  // In the PDF lines 4 and 20 contain only the answers to 3 and 19.
  q(6, '3–4', infra, 'n. pudendus', ['n. gluteus superior', 'n. femoralis', 'n. obturatorius']),
  q(6, 5, nerve, 'n. femoralis', ['n. obturatorius', 'n. ischiadicus', 'n. cutaneus femoris lateralis'], 264),
  q(7, 6, 'Какой нерв иннервирует переднюю группу мышц бедра?', 'n. femoralis', ['n. obturatorius', 'n. ischiadicus', 'n. tibialis']),
  q(7, 7, lumbar, 'n. femoralis', ['n. ischiadicus', 'n. gluteus superior', 'n. pudendus']),
  q(7, 8, 'Ветвями какого нерва являются nn. plantares medialis et lateralis?', 'n. tibialis', ['n. peroneus profundus', 'n. suralis', 'n. saphenus']),
  q(7, 9, 'Ветвью какого нерва является n. saphenus?', 'n. femoralis', ['n. obturatorius', 'n. tibialis', 'n. ischiadicus']),
  q(7, 10, thigh, 'n. femoralis', ['n. cutaneus femoris posterior', 'n. cutaneus femoris lateralis', 'n. obturatorius'], 275),
  q(7, 11, 'Какой из этих нервов выходит через lacuna musculorum?', 'n. femoralis', ['n. obturatorius', 'n. ischiadicus', 'n. pudendus']),
  q(7, 12, 'Какой нерв проходит в canalis adductorius?', 'n. saphenus', ['n. tibialis', 'n. obturatorius', 'n. cutaneus femoris lateralis']),
  q(7, 13, thigh, 'n. cutaneus femoris lateralis', ['n. cutaneus femoris posterior', 'n. femoralis', 'n. obturatorius'], 274),
  q(8, 14, lumbar, 'n. obturatorius', ['n. gluteus inferior', 'n. ischiadicus', 'n. cutaneus femoris posterior']),
  q(8, 15, 'В каком канале проходит отмеченный нерв?', 'canalis cruropopliteus', ['canalis adductorius', 'canalis musculoperoneus superior', 'canalis obturatorius'], 300),
  q(8, 16, lumbar, 'n. cutaneus femoris lateralis', ['n. cutaneus femoris posterior', 'n. ischiadicus', 'n. gluteus superior']),
  q(8, 17, 'Ветви какого нерва иннервируют кожу подошвы?', 'n. tibialis', ['n. peroneus profundus', 'n. peroneus superficialis', 'n. femoralis']),
  q(8, 18, sacral, 'n. cutaneus femoris posterior', ['n. cutaneus femoris lateralis', 'n. obturatorius', 'n. femoralis']),
  q(8, '19–20', infra, 'n. ischiadicus', ['n. gluteus superior', 'n. obturatorius', 'n. genitofemoralis']),
  q(8, 21, 'Какой нерв проходит в canalis cruropopliteus?', 'n. tibialis', ['n. peroneus communis', 'n. peroneus superficialis', 'n. saphenus']),
  q(8, 22, nerve, 'n. obturatorius', ['n. femoralis', 'n. ischiadicus', 'n. ilioinguinalis'], 299),
  q(9, 23, 'Какие нервы или их ветви проходят в паховом канале?', ['n. ilioinguinalis', 'r. genitalis n. genitofemoralis'], ['n. femoralis', 'n. obturatorius', 'n. pudendus']),
  q(9, 24, 'Какой нерв проходит в canalis musculoperoneus superior после деления n. peroneus communis?', 'n. peroneus superficialis', ['n. tibialis', 'n. saphenus', 'n. suralis']),
  q(9, 25, 'Какой нерв иннервирует передние мышцы голени?', 'n. peroneus profundus', ['n. tibialis', 'n. peroneus superficialis', 'n. saphenus']),
  q(9, 26, thigh, 'n. cutaneus femoris posterior', ['n. cutaneus femoris lateralis', 'n. femoralis', 'n. obturatorius'], 328),
  q(9, 27, 'Через какое образование проходит отмеченный нерв?', 'lacuna musculorum', ['lacuna vasorum', 'canalis obturatorius', 'foramen infrapiriforme'], 327),
  q(9, 28, 'Какой нерв иннервирует заднюю группу мышц бедра?', 'n. ischiadicus', ['n. femoralis', 'n. obturatorius', 'n. gluteus inferior']),
];

const legVessels1 = [
  q(10, 1, vein, 'v. saphena magna', ['v. femoralis', 'v. poplitea', 'v. tibialis anterior']),
  q(10, 2, origin, 'a. femoralis', ['a. tibialis posterior', 'a. tibialis anterior', 'a. iliaca externa'], 352,
    'В PDF указана a. tibialis posterior. Стрелка у колена указывает на a. poplitea, продолжение a. femoralis. См. также с. 13, № 13 и Привес, с. 464.'),
  q(10, 3, 'В какую вену продолжается v. femoralis под паховой связкой?', 'v. iliaca externa', ['v. iliaca interna', 'v. iliaca communis', 'v. poplitea']),
  q(10, 4, xray, 'a. plantaris lateralis', ['a. dorsalis pedis', 'a. tibialis anterior', 'a. poplitea'], 353),
  q(10, 5, arch, 'a. plantaris profunda', ['a. arcuata', 'a. tarsalis lateralis', 'a. metatarsea dorsalis I']),
  q(10, 6, 'Какая артерия проходит в canalis musculoperoneus inferior?', 'a. peronea (fibularis)', ['a. tibialis anterior', 'a. poplitea', 'a. tibialis posterior']),
  q(10, 7, 'Какая из этих артерий является ветвью a. femoralis?', 'a. pudenda externa', ['a. pudenda interna', 'a. epigastrica inferior', 'a. obturatoria']),
  q(10, 8, 'В какую вену впадает глубокая вена бедра?', 'v. femoralis', ['v. poplitea', 'v. iliaca interna', 'v. saphena magna']),
  q(10, 9, xray, 'a. tibialis posterior', ['a. tibialis anterior', 'a. dorsalis pedis', 'a. poplitea'], 369),
  q(11, 10, 'Какая артерия проходит в canalis cruropopliteus до выхода к медиальной лодыжке?', 'a. tibialis posterior', ['a. dorsalis pedis', 'a. femoralis', 'a. plantaris lateralis']),
  q(11, 11, 'Какая из этих артерий проходит в canalis adductorius?', 'a. femoralis', ['a. profunda femoris', 'a. tibialis anterior', 'a. obturatoria']),
  q(11, 12, xray, 'a. poplitea', ['a. femoralis', 'a. tibialis anterior', 'a. tibialis posterior'], 370),
  q(11, 13, 'В какую вену обычно впадает v. saphena magna?', 'v. femoralis', ['v. poplitea', 'v. iliaca externa', 'v. profunda femoris'], undefined,
    'В PDF указана v. poplitea. В неё обычно впадает малая подкожная вена, а большая впадает в бедренную. См. также с. 12, № 5–6 и Привес, с. 484–485.'),
  q(11, 14, 'Ветвью какой артерии является a. recurrens tibialis anterior?', 'a. tibialis anterior', ['a. tibialis posterior', 'a. peronea', 'a. femoralis']),
  q(11, 15, 'Ветвями какой артерии являются aa. plantares medialis et lateralis?', 'a. tibialis posterior', ['a. tibialis anterior', 'a. dorsalis pedis', 'a. peronea']),
  q(11, 16, origin, 'a. tibialis anterior', ['a. tibialis posterior', 'a. peronea', 'a. poplitea'], 371),
  q(11, 17, 'Продолжением какой артерии является a. poplitea?', 'a. femoralis', ['a. profunda femoris', 'a. tibialis anterior', 'a. iliaca externa']),
];

const legVessels2 = [
  q(12, 1, 'Ветвью какой артерии является a. genus media?', 'a. poplitea', ['a. femoralis', 'a. tibialis anterior', 'a. profunda femoris']),
  q(12, 2, 'Продолжением какой артерии является a. dorsalis pedis?', 'a. tibialis anterior', ['a. tibialis posterior', 'a. peronea', 'a. poplitea']),
  q(12, 3, vein, 'v. saphena magna', ['v. profunda femoris', 'v. tibialis posterior', 'v. poplitea']),
  q(12, 4, 'В какую вену впадает v. profunda femoris?', 'v. femoralis', ['v. saphena magna', 'v. poplitea', 'v. iliaca externa']),
  q(12, 5, 'В какую вену обычно впадает v. saphena magna?', 'v. femoralis', ['v. profunda femoris', 'v. poplitea', 'v. saphena parva']),
  q(12, 6, 'В какую вену обычно впадает v. saphena parva?', 'v. poplitea', ['v. femoralis', 'v. iliaca externa', 'v. profunda femoris']),
  q(12, 7, arch, 'a. plantaris profunda', ['a. metatarsea dorsalis I', 'a. tarsalis lateralis', 'a. arcuata']),
  q(12, 8, 'Какая из этих артерий является ветвью бедренной артерии?', 'a. epigastrica superficialis', ['a. epigastrica inferior', 'a. pudenda interna', 'a. obturatoria']),
  q(12, 9, 'В какую вену переходит v. femoralis?', 'v. iliaca externa', ['v. poplitea', 'v. iliaca interna', 'v. saphena magna'], undefined,
    'В PDF указана v. poplitea. Эта вена переходит в бедренную, а бедренная продолжается в наружную подвздошную. См. также с. 10, № 3 и Привес, с. 484.'),
  q(12, 10, origin, 'a. tibialis posterior', ['a. tibialis anterior', 'a. dorsalis pedis', 'a. peronea'], 388),
  q(12, 11, origin, 'a. tibialis anterior', ['a. tibialis posterior', 'a. poplitea', 'a. peronea'], 389),
  q(12, 12, xray, 'a. femoralis', ['a. poplitea', 'a. iliaca interna', 'a. tibialis posterior'], 390),
  q(13, 13, origin, 'a. femoralis', ['a. profunda femoris', 'a. iliaca externa', 'a. tibialis posterior'], 436),
  q(13, 14, origin, 'a. iliaca externa', ['a. femoralis', 'a. iliaca interna', 'a. poplitea'], 437,
    'В ключе PDF стоит «феморалис». На снимке отмечена сама a. femoralis, как на с. 12, № 12. Она продолжает a. iliaca externa. Привес, с. 463.'),
  q(13, 15, 'Ветвями какой артерии обычно являются aa. metatarseae dorsales II–IV?', 'a. arcuata', ['a. plantaris profunda', 'a. plantaris medialis', 'a. tibialis posterior']),
  q(13, 16, 'Ветвью какой артерии является a. recurrens tibialis posterior?', 'a. tibialis anterior', ['a. tibialis posterior', 'a. peronea', 'a. femoralis']),
  q(13, 17, 'Продолжением какой вены является v. femoralis?', 'v. poplitea', ['v. profunda femoris', 'v. saphena magna', 'v. iliaca externa']),
  q(13, 18, 'Ветвью какой артерии является a. genus descendens?', 'a. femoralis', ['a. poplitea', 'a. tibialis anterior', 'a. profunda femoris']),
  q(13, 19, 'От какой артерии непосредственно отходит a. metatarsea dorsalis I?', 'a. dorsalis pedis', ['a. arcuata', 'a. plantaris medialis', 'a. tibialis posterior']),
];

const lymph = [
  q(13, 1, 'Какой лимфатический ствол служит основным путём оттока лимфы от нижней конечности?', 'truncus lumbalis', ['truncus subclavius', 'truncus intestinalis', 'truncus jugularis']),
  q(13, 2, 'В какие лимфатические узлы преимущественно оттекает лимфа от латеральных отделов молочной железы?', 'axillares', ['parasternales', 'lumbales', 'cubitales']),
  q(13, 3, chest, ['intercostales', 'parasternales'], ['mediastinales', 'bronchopulmonales', 'tracheobronchiales']),
  q(13, 4, 'Какой лимфатический ствол собирает лимфу от верхней конечности?', 'truncus subclavius', ['truncus lumbalis', 'truncus jugularis', 'truncus bronchomediastinalis']),
  q(14, 5, nodes, 'mastoidei', ['parotidei', 'submandibulares', 'submentales'], 473),
  q(14, 6, chest, ['parasternales', 'intercostales'], ['tracheobronchiales', 'pulmonales', 'mediastinales']),
  q(14, 7, 'Какой лимфатический ствол служит основным путём оттока лимфы от органов грудной полости?', 'truncus bronchomediastinalis', ['truncus subclavius', 'truncus jugularis', 'truncus intestinalis']),
  q(14, 8, 'В какие паховые лимфатические узлы направляются глубокие лимфатические сосуды нижней конечности?', 'inguinales profundi', ['inguinales superficiales', 'iliaci interni', 'lumbales']),
  q(14, 9, 'При слиянии каких парных стволов обычно образуется ductus thoracicus?', 'trunci lumbales', ['trunci jugulares', 'trunci subclavii', 'trunci bronchomediastinales']),
  q(14, 10, 'Какие лимфатические узлы брюшной полости являются париетальными?', 'lumbales', ['coeliaci', 'mesenterici superiores', 'gastrici']),
  q(14, 11, 'Какие лимфатические узлы являются регионарными для верхней конечности?', 'axillares', ['inguinales', 'parasternales', 'mediastinales']),
  q(14, 12, 'Какие лимфатические узлы являются регионарными для нижней конечности?', 'inguinales', ['axillares', 'cubitales', 'mesenterici']),
  q(14, 13, 'Какие лимфатические узлы являются регионарными для органов таза?', 'iliaci interni', ['axillares', 'coeliaci', 'poplitei']),
  q(14, 14, 'В какие подмышечные лимфатические узлы впадают глубокие лимфатические сосуды верхней конечности?', 'axillares profundi', ['axillares superficiales', 'parasternales', 'mediastinales']),
  q(14, 15, 'Какой лимфатический ствол собирает лимфу от головы?', 'truncus jugularis', ['truncus subclavius', 'truncus lumbalis', 'truncus bronchomediastinalis']),
  q(14, 16, 'Какие лимфатические узлы грудной полости являются висцеральными?', 'mediastinales', ['parasternales', 'intercostales', 'phrenici superiores']),
  q(14, 17, nodes, 'submandibulares', ['mastoidei', 'parotidei', 'occipitales'], 474),
  q(15, 18, 'Какие лимфатические узлы относятся к передним шейным?', 'paratracheales', ['retropharyngeales', 'supraclaviculares', 'mastoidei']),
  q(15, 19, nodes, 'parotidei', ['mastoidei', 'submandibulares', 'submentales'], 505),
  q(15, 20, 'Какие группы лимфатических узлов брюшной полости относятся к висцеральным?', ['coeliaci', 'mesenterici'], ['lumbales', 'phrenici inferiores', 'iliaci externi']),
  q(15, 21, 'В какие узлы впадают латеральные поверхностные лимфатические сосуды верхней конечности по Привесу?', 'axillares superficiales', ['axillares profundi', 'cubitales', 'parasternales']),
  q(15, 22, 'В какие узлы впадают заднелатеральные поверхностные лимфатические сосуды нижней конечности?', 'poplitei', ['inguinales superficiales', 'inguinales profundi', 'iliaci interni']),
  q(15, 23, 'В какие узлы впадает часть медиальных поверхностных лимфатических сосудов верхней конечности, идущих с v. basilica?', 'cubitales', ['parasternales', 'mediastinales', 'supraclaviculares']),
  q(15, 24, 'В какие узлы впадают медиальные поверхностные лимфатические сосуды нижней конечности?', 'inguinales superficiales', ['poplitei', 'inguinales profundi', 'iliaci interni']),
  q(15, 25, 'Какой лимфатический ствол собирает лимфу от шеи?', 'truncus jugularis', ['truncus lumbalis', 'truncus bronchomediastinalis', 'truncus subclavius']),
  q(15, 26, 'Какие лимфатические узлы относятся к латеральным шейным по Привесу?', 'retropharyngeales', ['paratracheales', 'pretracheales', 'prelaryngei']),
  q(15, 27, 'Какой лимфатический ствол служит основным путём оттока лимфы от таза?', 'truncus lumbalis', ['truncus intestinalis', 'truncus subclavius', 'truncus jugularis']),
  q(15, 28, nodes, 'supraclaviculares', ['parasternales', 'axillares', 'intercostales'], 506),
  q(15, 29, nodes, 'parasternales', ['supraclaviculares', 'axillares', 'mediastinales'], 507),
  q(16, 30, 'В какие лимфатические узлы направляется лимфа от медиальных отделов молочной железы?', 'parasternales', ['cubitales', 'inguinales', 'parotidei']),
];

export const sections = [
  { title: 'Плечевое сплетение', detail: 'Ветви, иннервация и топография руки', questions: armNerves },
  { title: 'Сосуды верхней конечности', detail: 'Подмышечная и плечевая артерии, вены', questions: armVessels },
  { title: 'Поясничное и крестцовое сплетения', detail: 'Ветви, иннервация и топография ноги', questions: legNerves },
  { title: 'Бедренная артерия · I', detail: 'Сосуды нижней конечности, с. 10–11', questions: legVessels1 },
  { title: 'Сосуды нижней конечности · II', detail: 'Второй набор, с. 12–13', questions: legVessels2 },
  { title: 'Лимфатическая система', detail: 'Стволы, группы узлов и пути оттока', questions: lymph },
];

export const bank = sections.flatMap(({ questions }, topic) => questions.map(question => ({ ...question, topic })));
