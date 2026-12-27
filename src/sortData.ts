import { M, QUESTIONS, TOPICS, type TopicId } from './data';

export interface SortBin {
  label: string;
  terms: string[];
  tags: Record<string, string>;
}

export interface SortSet {
  id: string;
  title: string;
  topic: TopicId;
  color: string;
  bins: SortBin[];
}

interface Src {
  prompt: string;
  tag?: string;
  only?: string[];
  except?: string[];
}

interface BinSpec {
  label: string;
  src: Array<string | Src>;
  extra?: string[];
}

interface SetSpec {
  id: string;
  title: string;
  topic: TopicId;
  bins: BinSpec[];
  dual?: string;
}

const SPECS: SetSpec[] = [
  {
    id: 'handArches',
    title: 'Дуги и сети кисти',
    topic: 'hand',
    bins: [
      {
        label: 'Поверхностная ладонная дуга|arcus palmaris superficialis',
        src: [
          { prompt: 'Поверхностную ладонную дугу образуют', tag: 'образует' },
          { prompt: 'От поверхностной ладонной дуги отходят', tag: 'отходит' },
        ],
      },
      {
        label: 'Глубокая ладонная дуга|arcus palmaris profundus',
        src: [
          { prompt: 'Глубокую ладонную дугу образуют', tag: 'образует' },
          { prompt: 'От глубокой ладонной дуги отходят', tag: 'отходит' },
        ],
      },
      { label: 'Ладонная сеть запястья|rete carpi palmare', src: [{ prompt: 'Ладонную сеть запястья образуют', tag: 'образует' }] },
      { label: 'Тыльная сеть запястья|rete carpi dorsale', src: [{ prompt: 'Тыльную сеть запястья образуют', tag: 'образует' }] },
    ],
  },
  {
    id: 'armArteries',
    title: 'Чья это ветвь? Артерии руки',
    topic: 'armArt',
    bins: [
      { label: 'Плечевая артерия|a. brachialis', src: ['Ветви плечевой артерии'] },
      { label: 'Глубокая артерия плеча|a. profunda brachii', src: ['Ветви глубокой артерии плеча'] },
      { label: 'Лучевая артерия|a. radialis', src: ['Ветви лучевой артерии'] },
      { label: 'Локтевая артерия|a. ulnaris', src: ['Ветви локтевой артерии'] },
    ],
  },
  {
    id: 'legArteries',
    title: 'Чья это ветвь? Бедро и подколенная ямка',
    topic: 'legArt',
    bins: [
      { label: 'Бедренная артерия|a. femoralis', src: ['Ветви бедренной артерии'] },
      { label: 'Глубокая артерия бедра|a. profunda femoris', src: ['Ветви глубокой артерии бедра'] },
      { label: 'Подколенная артерия|a. poplitea', src: ['Ветви подколенной артерии'] },
    ],
  },
  {
    id: 'shinArteries',
    title: 'Чья это ветвь? Голень и стопа',
    topic: 'legArt',
    bins: [
      { label: 'Передняя большеберцовая|a. tibialis anterior', src: ['Ветви передней большеберцовой артерии'] },
      { label: 'Задняя большеберцовая|a. tibialis posterior', src: ['Ветви задней большеберцовой артерии'] },
      { label: 'Тыльная артерия стопы|a. dorsalis pedis', src: ['Ветви тыльной артерии стопы'] },
    ],
  },
  {
    id: 'armJoints',
    title: 'Плечевой или локтевой сустав?',
    topic: 'elbow',
    bins: [
      { label: 'Плечевой сустав|art. humeri', src: ['Кровоснабжение плечевого сустава (rete articulare)'] },
      { label: 'Локтевой сустав|rete articulare cubiti', src: ['Кровоснабжение локтевого сустава (rete articulare cubiti)'] },
    ],
  },
  {
    id: 'legJoints',
    title: 'Тазобедренный, коленный, голеностопный',
    topic: 'knee',
    bins: [
      { label: 'Тазобедренный сустав|art. coxae', src: ['Кровоснабжение тазобедренного сустава'] },
      { label: 'Коленный сустав|rete articulare genus', src: ['Кровоснабжение коленного сустава (rete articulare genus)'] },
      { label: 'Голеностопный сустав|art. talocruralis', src: ['Кровоснабжение голеностопного сустава'] },
    ],
  },
  {
    id: 'footBlood',
    title: 'Кровоснабжение стопы: тыл или подошва',
    topic: 'foot',
    bins: [
      { label: 'Тыл стопы|dorsum pedis', src: ['Кровоснабжение мышц и кожи тыла стопы'] },
      {
        label: 'Подошва|planta pedis',
        src: ['Кровоснабжение мышц и кожи подошвы'],
      },
    ],
  },
  {
    id: 'plexus',
    title: 'Поясничное или крестцовое сплетение',
    topic: 'lumbar',
    bins: [
      { label: 'Поясничное сплетение|plexus lumbalis', src: ['Нервы поясничного сплетения'] },
      { label: 'Крестцовое сплетение|plexus sacralis', src: ['Нервы крестцового сплетения'] },
    ],
  },
  {
    id: 'nerveBranches',
    title: 'Чья это ветвь? Нервы ноги',
    topic: 'sacral',
    bins: [
      { label: 'Бедренный нерв|n. femoralis', src: ['Ветви бедренного нерва', { prompt: 'Ветви подкожного нерва (n. saphenus)', tag: 'через n. saphenus' }] },
      { label: 'Большеберцовый нерв|n. tibialis', src: ['Ветви большеберцового нерва'] },
      { label: 'Общий малоберцовый нерв|n. peroneus communis', src: ['Ветви общего малоберцового нерва'] },
      { label: 'Половой нерв|n. pudendus', src: ['Ветви полового нерва'] },
    ],
  },
  {
    id: 'thighMuscles',
    title: 'Кто иннервирует мышцы бедра',
    topic: 'thigh',
    dual: 'Двойная иннервация|два нерва',
    bins: [
      { label: 'Бедренный нерв|n. femoralis', src: ['Бедренный нерв иннервирует'] },
      { label: 'Запирательный нерв|n. obturatorius', src: ['Мышцы медиальной группы бедра — запирательный нерв'] },
      { label: 'Седалищный нерв|n. ischiadicus', src: ['Мышцы задней группы бедра от n. ischiadicus'] },
    ],
  },
  {
    id: 'shinMuscles',
    title: 'Кто иннервирует мышцы голени',
    topic: 'shin',
    bins: [
      { label: 'Глубокий малоберцовый|n. peroneus profundus', src: ['Глубокий малоберцовый нерв — мышцы голени'] },
      { label: 'Поверхностный малоберцовый|n. peroneus superficialis', src: ['Поверхностный малоберцовый нерв иннервирует'] },
      { label: 'Большеберцовый нерв|n. tibialis', src: ['Большеберцовый нерв — мышцы голени'] },
    ],
  },
  {
    id: 'footMuscles',
    title: 'Кто иннервирует мышцы стопы',
    topic: 'foot',
    bins: [
      { label: 'Медиальный подошвенный|n. plantaris medialis', src: ['Медиальный подошвенный нерв иннервирует'] },
      { label: 'Латеральный подошвенный|n. plantaris lateralis', src: ['Латеральный подошвенный нерв иннервирует'] },
      { label: 'Глубокий малоберцовый (тыл)|n. peroneus profundus', src: [], extra: [M.edb] },
    ],
  },
  {
    id: 'footSkin',
    title: 'Кто иннервирует кожу стопы',
    topic: 'foot',
    bins: [
      {
        label: 'Тыл стопы|dorsum pedis',
        src: [{ prompt: 'Кожа тыла стопы', except: ['Латеральный тыльный кожный нерв', 'Подкожный нерв'] }],
      },
      { label: 'Подошва|planta pedis', src: ['Кожа подошвы'] },
      { label: 'Медиальный край стопы|margo medialis', src: ['Кожа медиального края стопы'] },
      { label: 'Латеральный край стопы|margo lateralis', src: ['Кожа латерального края стопы и мизинца (тыл)'] },
    ],
  },
  {
    id: 'lnHeadNeck',
    title: 'Лимфоузлы: голова или шея',
    topic: 'lnHead',
    bins: [
      { label: 'Узлы головы|nodi capitis', src: ['Лимфоузлы головы'] },
      { label: 'Узлы шеи|nodi colli', src: ['Лимфоузлы шеи'] },
    ],
  },
  {
    id: 'lnDeepNeck',
    title: 'Глубокие шейные: передние или латеральные',
    topic: 'lnNeck',
    bins: [
      { label: 'Передние глубокие шейные|nodi cervicales anteriores profundi', src: ['Передние глубокие шейные узлы'] },
      { label: 'Латеральные глубокие шейные|nodi cervicales laterales profundi', src: ['Латеральные глубокие шейные узлы'] },
    ],
  },
  {
    id: 'lnChest',
    title: 'Грудная полость: париетальные или висцеральные',
    topic: 'lnChest',
    bins: [
      { label: 'Париетальные|nodi parietales', src: ['Париетальные лимфоузлы грудной полости'] },
      { label: 'Висцеральные|nodi viscerales', src: ['Висцеральные лимфоузлы грудной полости'] },
    ],
  },
  {
    id: 'lnAbd',
    title: 'Брюшная полость: где лежит узел',
    topic: 'lnAbd',
    bins: [
      { label: 'Париетальные|nodi parietales', src: ['Париетальные узлы брюшной полости'] },
      { label: 'По ветвям чревного ствола|truncus coeliacus', src: ['Висцеральные узлы по ходу ветвей чревного ствола'] },
      {
        label: 'По брыжеечным артериям (кишка)|aa. mesentericae',
        src: [
          'Висцеральные узлы по ходу брыжеечных артерий',
          { prompt: 'Лимфоузлы брюшной полости', only: ['Верхние брыжеечные узлы'] },
        ],
      },
    ],
  },
  {
    id: 'sacralBranches',
    title: 'Крестцовое сплетение: длинные или короткие ветви',
    topic: 'sacral',
    bins: [
      { label: 'Длинные ветви|rami longi', src: ['Длинные ветви крестцового сплетения'] },
      { label: 'Короткие ветви|rami breves', src: ['Короткие ветви крестцового сплетения'] },
    ],
  },
];

function ru(term: string): string {
  return term.split('|')[0];
}

function buildSet(spec: SetSpec): SortSet | null {
  const raw = spec.bins.map((bin) => {
    const terms: string[] = [];
    const tags: Record<string, string> = {};
    for (const entry of bin.src) {
      const src: Src = typeof entry === 'string' ? { prompt: entry } : entry;
      const q = QUESTIONS.find((item) => item.prompt === src.prompt);
      if (!q) {
        console.warn(`[sort] нет вопроса "${src.prompt}"`);
        continue;
      }
      for (const term of q.correct) {
        if (src.only && !src.only.some((name) => ru(term).startsWith(name))) continue;
        if (src.except && src.except.some((name) => ru(term).startsWith(name))) continue;
        if (!terms.includes(term)) terms.push(term);
        if (src.tag) tags[term] = src.tag;
      }
    }
    for (const term of bin.extra ?? []) if (!terms.includes(term)) terms.push(term);
    return { label: bin.label, terms, tags };
  });
  const count = new Map<string, number>();
  for (const bin of raw) for (const term of bin.terms) count.set(term, (count.get(term) ?? 0) + 1);
  const dual = [...count.entries()].filter(([, n]) => n > 1).map(([term]) => term);
  const bins = raw.map((bin) => ({ ...bin, terms: bin.terms.filter((term) => count.get(term) === 1) }));
  if (spec.dual && dual.length > 0) bins.push({ label: spec.dual, terms: dual, tags: {} });
  const kept = bins.filter((bin) => bin.terms.length > 0);
  if (kept.length < 2) return null;
  const color = TOPICS.find((t) => t.id === spec.topic)?.color ?? '#4bcffa';
  return { id: spec.id, title: spec.title, topic: spec.topic, color, bins: kept };
}

export const SORT_SETS: SortSet[] = SPECS.map(buildSet).filter((s): s is SortSet => s !== null);
