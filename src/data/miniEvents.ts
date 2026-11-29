import { NATION_TEXT_RU } from '../i18n/translations';
import { ActiveMiniEvent, GameState, NationId } from '../types/game';

interface MiniEventContext {
  state: GameState;
  playerId: NationId;
  activeWars: NationId[];
  peaceNeighbors: NationId[];
  hostileNeighbors: NationId[];
  ownedProvsCount: number;
}

interface MiniEventBlueprint {
  templateId: string;
  category: ActiveMiniEvent['category'];
  minDay: number;
  isEligible: (ctx: MiniEventContext) => boolean;
  build: (ctx: MiniEventContext, eventId: string) => ActiveMiniEvent;
}

function getRel(state: GameState, a: NationId, b: NationId) {
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  return state.diplomacy[key] || { status: 'peace', opinion: 0, napDaysRemaining: 0 };
}

function getNeighborNations(state: GameState, nationId: NationId): NationId[] {
  const owned = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
  const set = new Set<NationId>();
  for (const prov of owned) {
    for (const nid of prov.neighbors) {
      const adj = state.provinces[nid];
      if (adj && adj.ownerId !== nationId && !state.nations[adj.ownerId]?.eliminated) {
        set.add(adj.ownerId);
      }
    }
  }
  return Array.from(set);
}

const MINI_EVENT_BLUEPRINTS: MiniEventBlueprint[] = [
  {
    templateId: 'ev_industrial_overdrive',
    category: 'economy',
    minDay: 5,
    isEligible: () => true,
    build: (_ctx, eventId) => ({
      id: eventId,
      templateId: 'ev_industrial_overdrive',
      category: 'economy',
      title: 'War Bonds & Factory Shift',
      ruTitle: 'Военные займы и заводская смена',
      description:
        'Industrial directors propose extending night shifts across our workshops, while civilian committees ask to prioritize manpower reserves instead.',
      ruDescription:
        'Директора заводов предлагают продлить ночные смены ради снаряжения, а гражданские комитеты просят сделать упор на пополнение резервов.',
      highlightTag: 'Home Front Directive',
      ruHighlightTag: 'Директива тыла',
      options: [
        {
          id: 'overdrive_shells',
          label: 'Approve Overtime Munitions Quota',
          ruLabel: 'Утвердить план по боеприпасам',
          effectSummary: '+75 Supplies · -150 Manpower · Spirit: Overtime Surge (+12% Output, -8% Manpower, 30d)',
          ruEffectSummary: '+75 Снабж. · -150 Людей · Дух: Сверхурочная смена (+12% Выпуск, -8% Призыв, 30д)',
          tone: 'amber',
          suppliesDelta: 75,
          manpowerDelta: -150,
          grantSpirit: {
            id: 'ev_overtime_surge',
            name: 'Overtime Munitions Surge',
            ruName: 'Сверхурочный аврал',
            polarity: 'mixed',
            source: 'event',
            sourceLabel: 'War Bonds & Factory Shift',
            effectSummary: '+12% Factory Output · -8% Manpower Growth',
            ruEffectSummary: '+12% Выпуск фабрик · -8% Рост призыва',
            description: 'Round-the-clock factory shifts swell shell stockpiles while tiring civilian workers.',
            ruDescription: 'Круглосуточные смены на заводах ускоряют выпуск снарядов, но утомляют тыл.',
            durationDays: 30,
            modifierDeltas: { factoryOutput: 0.12, manpowerGrowthMod: -0.08 },
          },
        },
        {
          id: 'overdrive_reserves',
          label: 'Channel Bonds into Recruitment',
          ruLabel: 'Направить займы на мобилизацию',
          effectSummary: '+550 Manpower · +8 CP · +3% Stability · Spirit: Civic Mobilization (30d)',
          ruEffectSummary: '+550 Людей · +8 ОК · +3% Стаб. · Дух: Гражданский подъём (30д)',
          tone: 'emerald',
          manpowerDelta: 550,
          cpDelta: 8,
          stabilityDelta: 3,
          grantSpirit: {
            id: 'ev_civic_mobilization',
            name: 'Civic Mobilization',
            ruName: 'Гражданский подъём',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'War Bonds & Factory Shift',
            effectSummary: '+10% Manpower Growth · -8% Training Time',
            ruEffectSummary: '+10% Рост призыва · -8% Время обучения',
            description: 'Public bond rallies inspire volunteers and accelerate basic training camps.',
            ruDescription: 'Патриотические займы привлекают добровольцев и ускоряют учебные лагеря.',
            durationDays: 30,
            modifierDeltas: { manpowerGrowthMod: 0.10, trainingSpeedMod: -0.08 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_border_fortifications',
    category: 'military',
    minDay: 7,
    isEligible: (ctx) => ctx.hostileNeighbors.length > 0,
    build: (ctx, eventId) => {
      const rivalId = ctx.hostileNeighbors[0];
      const rivalEn = ctx.state.nations[rivalId].name;
      const rivalRu = NATION_TEXT_RU[rivalId]?.name || rivalEn;
      return {
        id: eventId,
        templateId: 'ev_border_fortifications',
        category: 'military',
        title: `Border Inspection Near ${rivalEn}`,
        ruTitle: `Инспекция границы с ${rivalRu}`,
        description: `Field engineers report heightened patrols from ${rivalEn} along the frontier. High command awaits funding priorities.`,
        ruDescription: `Военные инженеры сообщают об усилении патрулей страны ${rivalRu} у границы. Генштаб ждёт приказа о распределении ресурсов.`,
        highlightTag: 'Frontier Readiness',
        ruHighlightTag: 'Готовность границ',
        options: [
          {
            id: 'border_bunkers',
            label: 'Pour Concrete Frontier Bunkers',
            ruLabel: 'Укрепить приграничные рубежи',
            effectSummary: '+1 Fort Level · -35 Supplies',
            ruEffectSummary: '+1 Ур. укреплений · -35 Снабж.',
            tone: 'sky',
            suppliesDelta: -35,
            buildBonus: { kind: 'fort' },
          },
          {
            id: 'border_logistics',
            label: 'Stockpile Field Depots & Staff Plans',
            ruLabel: 'Запасти склады и планы штаба',
            effectSummary: '+50 Supplies · +10 CP',
            ruEffectSummary: '+50 Снабж. · +10 ОК',
            tone: 'amber',
            suppliesDelta: 50,
            cpDelta: 10,
          },
        ],
      };
    },
  },
  {
    templateId: 'ev_officer_academy',
    category: 'military',
    minDay: 10,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_officer_academy',
      category: 'military',
      title: 'General Staff Doctrine Debate',
      ruTitle: 'Дебаты в Военной академии',
      description:
        'Senior instructors are split between armored spearheads, deep defensive lines, and accelerated conscript drills.',
      ruDescription:
        'Преподаватели академии спорят о главном курсе: танковые прорывы, глубокая оборона или ускоренная подготовка новобранцев.',
      highlightTag: 'Doctrine Reform',
      ruHighlightTag: 'Реформа доктрины',
      options: [
        {
          id: 'academy_armor',
          label: 'Endorse Mobile Breakthroughs',
          ruLabel: 'Ставка на танковые прорывы',
          effectSummary: 'Spirit: Armored Doctrine (+10% Armor, +8% March Speed, 35d)',
          ruEffectSummary: 'Дух: Бронетанковая школа (+10% Танки, +8% Скорость, 35д)',
          tone: 'amber',
          grantSpirit: {
            id: 'ev_academy_armor',
            name: 'Armored Maneuver School',
            ruName: 'Бронетанковая школа',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'General Staff Doctrine Debate',
            effectSummary: '+10% Armor Attack · +8% March Speed',
            ruEffectSummary: '+10% Атака танков · +8% Скорость марша',
            description: 'Academy graduates drill deep armored spearhead tactics across operational staffs.',
            ruDescription: 'Выпускники академии внедряют приёмы глубокого танкового прорыва в войсках.',
            durationDays: 35,
            modifierDeltas: { armorAttack: 0.10, marchSpeedMod: 0.08 },
          },
        },
        {
          id: 'academy_defense',
          label: 'Adopt Elastic Defense Lines',
          ruLabel: 'Углубить эшелонированную оборону',
          effectSummary: 'Spirit: Deep Bastion Doctrine (+10% Defense, +6% Casualty Reduction, 35d)',
          ruEffectSummary: 'Дух: Школа глубокой обороны (+10% Оборона, -6% Потери, 35д)',
          tone: 'sky',
          grantSpirit: {
            id: 'ev_academy_defense',
            name: 'Deep Bastion Doctrine',
            ruName: 'Школа глубокой обороны',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'General Staff Doctrine Debate',
            effectSummary: '+10% Defense · +6% Casualty Reduction',
            ruEffectSummary: '+10% Оборона · +6% Снижение потерь',
            description: 'Field manuals emphasize interlocking fire zones and disciplined counter-battery fire.',
            ruDescription: 'Новые уставы учат эшелонированной обороне и сбережению личного состава.',
            durationDays: 35,
            modifierDeltas: { defenseBonus: 0.10, casualtyReduction: 0.06 },
          },
        },
        {
          id: 'academy_drills',
          label: 'Fast-Track Officer & Infantry Drills',
          ruLabel: 'Ускорить выпуск пехотных кадров',
          effectSummary: '+400 Manpower · Spirit: Accelerated Cadres (-12% Train Time, +6% INF, 35d)',
          ruEffectSummary: '+400 Людей · Дух: Ускоренный выпуск (-12% Найм, +6% Пехота, 35д)',
          tone: 'emerald',
          manpowerDelta: 400,
          grantSpirit: {
            id: 'ev_academy_cadres',
            name: 'Accelerated Officer Cadres',
            ruName: 'Ускоренный выпуск офицеров',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'General Staff Doctrine Debate',
            effectSummary: '-12% Training Time · +6% Infantry Attack',
            ruEffectSummary: '-12% Время обучения · +6% Атака пехоты',
            description: 'Shortened academy courses rush fresh platoon leaders straight into active divisions.',
            ruDescription: 'Ускоренные курсы командиров взводов быстро насыщают фронтовые части.',
            durationDays: 35,
            modifierDeltas: { trainingSpeedMod: -0.12, infantryAttack: 0.06 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_railway_bottleneck',
    category: 'economy',
    minDay: 12,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_railway_bottleneck',
      category: 'economy',
      title: 'Railway Logistics Bottleneck',
      ruTitle: 'Перегрузка железнодорожных узлов',
      description:
        'Freight trains backing up at main junctions threaten frontline deliveries unless marshaling yards are cleared.',
      ruDescription:
        'Заторы на главных железнодорожных узлах замедляют подвоз грузов к границе и требуют срочного решения.',
      highlightTag: 'Logistics Dispatch',
      ruHighlightTag: 'Служба тыла',
      options: [
        {
          id: 'rail_priority',
          label: 'Clear Priority Military Corridors',
          ruLabel: 'Расчистить военные эшелоны',
          effectSummary: '+8% March Speed · +10 CP · -35 Supplies',
          ruEffectSummary: '+8% Скорость марша · +10 ОК · -35 Снабж.',
          tone: 'emerald',
          suppliesDelta: -35,
          cpDelta: 10,
          modifierDeltas: { marchSpeedMod: 0.08 },
        },
        {
          id: 'rail_rationing',
          label: 'Requisition Spare Depot Freight',
          ruLabel: 'Изъять резервы со складов',
          effectSummary: '+75 Supplies · -4% Factory Output',
          ruEffectSummary: '+75 Снабж. · -4% Выпуск фабрик',
          tone: 'sky',
          suppliesDelta: 75,
          modifierDeltas: { factoryOutput: -0.04 },
        },
      ],
    }),
  },
  {
    templateId: 'ev_arms_smuggling',
    category: 'diplomacy',
    minDay: 9,
    isEligible: (ctx) => ctx.peaceNeighbors.length > 0,
    build: (ctx, eventId) => {
      const partnerId = ctx.peaceNeighbors[0];
      const partnerEn = ctx.state.nations[partnerId].name;
      const partnerRu = NATION_TEXT_RU[partnerId]?.name || partnerEn;
      return {
        id: eventId,
        templateId: 'ev_arms_smuggling',
        category: 'diplomacy',
        title: `Border Arms Convoy (${partnerEn})`,
        ruTitle: `Оружейный конвой на границе (${partnerRu})`,
        description: `Border guards intercepted an unmarked munitions train near ${partnerEn}. Merchants propose a quiet customs deal.`,
        ruDescription: `Пограничники перехватили состав с вооружением у границы со страной ${partnerRu}. Торговцы предлагают тихую сделку.`,
        highlightTag: 'Border Incident',
        ruHighlightTag: 'Инцидент на границе',
        options: [
          {
            id: 'convoy_treaty',
            label: `Cooperate With ${partnerEn} Customs`,
            ruLabel: `Согласовать с таможней (${partnerRu})`,
            effectSummary: `+60 Supplies · +15 Opinion (${partnerEn})`,
            ruEffectSummary: `+60 Снабж. · +15 Отношения (${partnerRu})`,
            tone: 'emerald',
            suppliesDelta: 60,
            targetNationId: partnerId,
            opinionDelta: 15,
            worldTensionDelta: 2,
          },
          {
            id: 'convoy_seize',
            label: 'Confiscate Entire Shipment',
            ruLabel: 'Конфисковать весь груз себе',
            effectSummary: `+105 Supplies · -16 Opinion (${partnerEn}) · +4% Tension`,
            ruEffectSummary: `+105 Снабж. · -16 Отношения (${partnerRu}) · +4% Напряж.`,
            tone: 'rose',
            suppliesDelta: 105,
            targetNationId: partnerId,
            opinionDelta: -16,
            worldTensionDelta: 4,
          },
        ],
      };
    },
  },
  {
    templateId: 'ev_home_guard',
    category: 'military',
    minDay: 14,
    isEligible: (ctx) => ctx.activeWars.length > 0,
    build: () => ({
      id: '',
      templateId: 'ev_home_guard',
      category: 'military',
      title: 'Regional Volunteers Mobilize',
      ruTitle: 'Призыв добровольческих отрядов',
      description:
        'Patriotic volunteer battalions are forming across towns and railway hubs, ready to either deploy as a fresh unit or reinforce existing divisions.',
      ruDescription:
        'В тыловых городах формируются отряды добровольцев: их можно свести в новую дивизию или направить в пополнение действующих войск.',
      highlightTag: 'Wartime Mobilization',
      ruHighlightTag: 'Военная мобилизация',
      options: [
        {
          id: 'volunteers_division',
          label: 'Muster Reserve Infantry Division',
          ruLabel: 'Сформировать резервную дивизию',
          effectSummary: '+1 Infantry Division · -45 Supplies',
          ruEffectSummary: '+1 Пехотная дивизия · -45 Снабж.',
          tone: 'emerald',
          suppliesDelta: -45,
          spawnInfantry: true,
        },
        {
          id: 'volunteers_pool',
          label: 'Feed Recruits into Active Manpower',
          ruLabel: 'Влить добровольцев в общий резерв',
          effectSummary: '+850 Manpower · +12 CP',
          ruEffectSummary: '+850 Людей · +12 ОК',
          tone: 'sky',
          manpowerDelta: 850,
          cpDelta: 12,
        },
      ],
    }),
  },
  {
    templateId: 'ev_radar_breakthrough',
    category: 'economy',
    minDay: 16,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_radar_breakthrough',
      category: 'economy',
      title: 'Signal Intelligence Breakthrough',
      ruTitle: 'Прорыв в радиоразведке',
      description:
        'Military scientists perfected early-warning direction finders and cipher routines ahead of schedule.',
      ruDescription:
        'Военные инженеры раньше срока завершили испытания станций пеленгации и новых шифровальных систем.',
      highlightTag: 'Technical Discovery',
      ruHighlightTag: 'Научный прорыв',
      options: [
        {
          id: 'signal_radar',
          label: 'Erect Radar Station in Capital',
          ruLabel: 'Построить радар в столице',
          effectSummary: '+1 Radar Level · -30 Supplies',
          ruEffectSummary: '+1 Ур. радара · -30 Снабж.',
          tone: 'sky',
          suppliesDelta: -30,
          buildBonus: { kind: 'radar' },
        },
        {
          id: 'signal_cipher',
          label: 'Expand High Command Cipher Bureau',
          ruLabel: 'Усилить шифровальный отдел штаба',
          effectSummary: '+18 CP · +4% Defense',
          ruEffectSummary: '+18 ОК · +4% Оборона',
          tone: 'amber',
          cpDelta: 18,
          modifierDeltas: { defenseBonus: 0.04 },
        },
      ],
    }),
  },
  {
    templateId: 'ev_diplomatic_gala',
    category: 'diplomacy',
    minDay: 8,
    isEligible: (ctx) =>
      ctx.peaceNeighbors.some((nid) => {
        const op = getRel(ctx.state, ctx.playerId, nid).opinion;
        return op >= -35 && op <= 55;
      }),
    build: (ctx, eventId) => {
      const targetId =
        ctx.peaceNeighbors.find((nid) => {
          const op = getRel(ctx.state, ctx.playerId, nid).opinion;
          return op >= -35 && op <= 55;
        }) || ctx.peaceNeighbors[0];
      const targetEn = ctx.state.nations[targetId].name;
      const targetRu = NATION_TEXT_RU[targetId]?.name || targetEn;
      return {
        id: eventId,
        templateId: 'ev_diplomatic_gala',
        category: 'diplomacy',
        title: `Diplomatic Summit With ${targetEn}`,
        ruTitle: `Дипломатический приём: ${targetRu}`,
        description: `Envoys from ${targetEn} arrived for bilateral talks. We can invest political capital into warmer ties or rally domestic support.`,
        ruDescription: `Послы страны ${targetRu} прибыли на переговоры. Мы можем укрепить внешние связи или сосредоточиться на внутренней мобилизации.`,
        highlightTag: 'Foreign Ministry',
        ruHighlightTag: 'МИД · Переговоры',
        options: [
          {
            id: 'gala_goodwill',
            label: `Sign Goodwill Protocol With ${targetEn}`,
            ruLabel: `Улучшить отношения (${targetRu})`,
            effectSummary: `+22 Opinion (${targetEn}) · -8 CP`,
            ruEffectSummary: `+22 Отношения (${targetRu}) · -8 ОК`,
            tone: 'sky',
            cpDelta: -8,
            targetNationId: targetId,
            opinionDelta: 22,
          },
          {
            id: 'gala_domestic',
            label: 'Focus on Domestic Command Morale',
            ruLabel: 'Сделать ставку на внутренний штаб',
            effectSummary: '+15 CP · +45 Supplies',
            ruEffectSummary: '+15 ОК · +45 Снабж.',
            tone: 'amber',
            cpDelta: 15,
            suppliesDelta: 45,
          },
        ],
      };
    },
  },
  {
    templateId: 'ev_war_exhaustion',
    category: 'internal',
    minDay: 24,
    isEligible: (ctx) => ctx.activeWars.length >= 1,
    build: () => ({
      id: '',
      templateId: 'ev_war_exhaustion',
      category: 'internal',
      title: 'Frontline Fatigue Reports',
      ruTitle: 'Доклады об усталости на фронте',
      description:
        'Sustained combat operations are straining field units. Officers request either medical relief convoys or strict offensive orders.',
      ruDescription:
        'Затяжные бои изматывают передовые части. Командиры просят либо санитарное пополнение, либо жёсткое усиление натиска.',
      highlightTag: 'Army Morale',
      ruHighlightTag: 'Боевой дух',
      options: [
        {
          id: 'fatigue_relief',
          label: 'Send Medical & Supply Convoys',
          ruLabel: 'Отправить медиков и обозы тыла',
          effectSummary: '+500 Manpower · -50 Supplies · Spirit: Frontline Field Hospitals (30d)',
          ruEffectSummary: '+500 Людей · -50 Снабж. · Дух: Полевые госпитали (30д)',
          tone: 'emerald',
          suppliesDelta: -50,
          manpowerDelta: 500,
          grantSpirit: {
            id: 'ev_medical_relief',
            name: 'Frontline Field Hospitals',
            ruName: 'Полевые госпитали',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'Frontline Fatigue Reports',
            effectSummary: '+12% Casualty Reduction · +5% Defense',
            ruEffectSummary: '+12% Снижение потерь · +5% Оборона',
            description: 'Expanded triage stations and rotation billets steady tired frontline regiments.',
            ruDescription: 'Развёрнутые лазареты и ротация подразделений берегут солдат на передовой.',
            durationDays: 30,
            modifierDeltas: { casualtyReduction: 0.12, defenseBonus: 0.05 },
          },
        },
        {
          id: 'fatigue_discipline',
          label: 'Issue Relentless Offensive Orders',
          ruLabel: 'Усилить боевой натиск и дисциплину',
          effectSummary: '+14 CP · -350 Manpower · Spirit: Punitive March Orders (+12% INF, -10% Losses, 30d)',
          ruEffectSummary: '+14 ОК · -350 Людей · Дух: Жёсткий натиск (+12% Пех., +10% Потери, 30д)',
          tone: 'rose',
          cpDelta: 14,
          manpowerDelta: -350,
          grantSpirit: {
            id: 'ev_relentless_push',
            name: 'Punitive March Orders',
            ruName: 'Приказ ни шагу назад',
            polarity: 'mixed',
            source: 'event',
            sourceLabel: 'Frontline Fatigue Reports',
            effectSummary: '+12% Infantry Attack · -10% Casualty Reduction · -6% Defense',
            ruEffectSummary: '+12% Атака пехоты · +10% Потери · -6% Оборона',
            description: 'Commanders drive exhausted units forward at any cost, trading heavier losses for shock power.',
            ruDescription: 'Командиры гонят уставшие полки в атаку любой ценой, повышая пробивную мощь и потери.',
            durationDays: 30,
            modifierDeltas: { infantryAttack: 0.12, casualtyReduction: -0.10, defenseBonus: -0.06 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_factory_expansion',
    category: 'economy',
    minDay: 14,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_factory_expansion',
      category: 'economy',
      title: 'Industrial Syndicate Proposal',
      ruTitle: 'Предложение промышленного синдиката',
      description:
        'Heavy engineering firms offer to convert civilian tooling into an extra munitions assembly line if backed by state reserves.',
      ruDescription:
        'Промышленный синдикат готов переоборудовать цеха под новую военную фабрику при государственной поддержке.',
      highlightTag: 'Industrial Growth',
      ruHighlightTag: 'Промышленный рост',
      options: [
        {
          id: 'syndicate_factory',
          label: 'Co-Fund New Factory Line',
          ruLabel: 'Открыть новую фабрику в столице',
          effectSummary: '+1 Factory · -50 Supplies',
          ruEffectSummary: '+1 Фабрика · -50 Снабж.',
          tone: 'amber',
          suppliesDelta: -50,
          buildBonus: { kind: 'factory' },
        },
        {
          id: 'syndicate_tax',
          label: 'Collect Emergency War Tax Instead',
          ruLabel: 'Ввести разовый оборонный сбор',
          effectSummary: '+85 Supplies · +10 CP',
          ruEffectSummary: '+85 Снабж. · +10 ОК',
          tone: 'emerald',
          suppliesDelta: 85,
          cpDelta: 10,
        },
      ],
    }),
  },
  {
    templateId: 'ev_nation_germany_autobahn',
    category: 'military',
    minDay: 6,
    isEligible: (ctx) => ctx.playerId === 'germany',
    build: () => ({
      id: '',
      templateId: 'ev_nation_germany_autobahn',
      category: 'military',
      title: 'Motorway & Panzer Convoy Drills',
      ruTitle: 'Учения бронетанковых колонн',
      description:
        'Rapid mobilization along the highway network allows armor columns to test fast encirclement tactics across central depots.',
      ruDescription:
        'Скоростные магистрали позволяют проверить быструю переброску танковых колонн и снабжения к западным и восточным рубежам.',
      highlightTag: 'Germany · Rapid Corps',
      ruHighlightTag: 'Германия · Быстрый корпус',
      options: [
        {
          id: 'ger_panzer',
          label: 'Prioritize Armored Spearheads',
          ruLabel: 'Усилить танковый прорыв',
          effectSummary: '+8% Armor Attack · +6% March Speed · -35 Supplies',
          ruEffectSummary: '+8% Атака танков · +6% Скорость · -35 Снабж.',
          tone: 'amber',
          suppliesDelta: -35,
          modifierDeltas: { armorAttack: 0.08, marchSpeedMod: 0.06 },
        },
        {
          id: 'ger_supply',
          label: 'Expand Forward Fuel Depots',
          ruLabel: 'Пополнить передовые склады',
          effectSummary: '+80 Supplies · +12 CP',
          ruEffectSummary: '+80 Снабж. · +12 ОК',
          tone: 'emerald',
          suppliesDelta: 80,
          cpDelta: 12,
        },
      ],
    }),
  },
  {
    templateId: 'ev_nation_ussr_urals',
    category: 'economy',
    minDay: 6,
    isEligible: (ctx) => ctx.playerId === 'ussr',
    build: () => ({
      id: '',
      templateId: 'ev_nation_ussr_urals',
      category: 'economy',
      title: 'Eastern Industrial Reserve',
      ruTitle: 'Уральский промышленный резерв',
      description:
        'Planning commissars stand ready to expand central machinery plants or call up deep-rear reserve cohorts.',
      ruDescription:
        'Госплан готов развернуть дополнительный заводской цех в тылу или провести досрочный набор резервных подразделений.',
      highlightTag: 'USSR · Strategic Depth',
      ruHighlightTag: 'СССР · Глубокий тыл',
      options: [
        {
          id: 'ussr_plant',
          label: 'Commission Heavy Machinery Plant',
          ruLabel: 'Развернуть тяжёлый завод',
          effectSummary: '+1 Factory · -40 Supplies',
          ruEffectSummary: '+1 Фабрика · -40 Снабж.',
          tone: 'amber',
          suppliesDelta: -40,
          buildBonus: { kind: 'factory' },
        },
        {
          id: 'ussr_reserves',
          label: 'Mobilize Deep-Rear Reservists',
          ruLabel: 'Призвать резервистов из глубины',
          effectSummary: '+1,200 Manpower · +10 CP',
          ruEffectSummary: '+1,200 Людей · +10 ОК',
          tone: 'emerald',
          manpowerDelta: 1200,
          cpDelta: 10,
        },
      ],
    }),
  },
  {
    templateId: 'ev_nation_maritime_straits',
    category: 'diplomacy',
    minDay: 8,
    isEligible: (ctx) =>
      ctx.playerId === 'italy' ||
      ctx.playerId === 'turkey' ||
      ctx.playerId === 'spain' ||
      ctx.playerId === 'portugal' ||
      ctx.playerId === 'greece' ||
      ctx.playerId === 'uk' ||
      ctx.playerId === 'france' ||
      ctx.playerId === 'yugoslavia' ||
      ctx.playerId === 'algeria' ||
      ctx.playerId === 'african_union' ||
      ctx.playerId === 'morocco',
    build: () => ({
      id: '',
      templateId: 'ev_nation_maritime_straits',
      category: 'diplomacy',
      title: 'Coastal Straits & Shipping Patrols',
      ruTitle: 'Контроль морских проливов',
      description:
        'Admiralty patrols report dense merchant traffic near strategic sea crossings. We can fortify coastal batteries or tighten shipping tariffs.',
      ruDescription:
        'Морские патрули докладывают об оживлённом движении судов у проливов. Можно укрепить береговые батареи или собрать торговые пошлины.',
      highlightTag: 'Maritime Doctrine',
      ruHighlightTag: 'Морская доктрина',
      options: [
        {
          id: 'straits_fortify',
          label: 'Reinforce Coastal Crossing Batteries',
          ruLabel: 'Укрепить береговые батареи',
          effectSummary: '+1 Fort Level · +4% Defense · -30 Supplies',
          ruEffectSummary: '+1 Ур. укреплений · +4% Оборона · -30 Снабж.',
          tone: 'sky',
          suppliesDelta: -30,
          buildBonus: { kind: 'fort' },
          modifierDeltas: { defenseBonus: 0.04 },
        },
        {
          id: 'straits_tolls',
          label: 'Impose Strategic Transit Tariffs',
          ruLabel: 'Ввести транзитные сборы на проливах',
          effectSummary: '+85 Supplies · +10 CP · +3% Tension',
          ruEffectSummary: '+85 Снабж. · +10 ОК · +3% Напряж.',
          tone: 'amber',
          suppliesDelta: 85,
          cpDelta: 10,
          worldTensionDelta: 3,
        },
      ],
    }),
  },
  {
    templateId: 'ev_nation_regional_coalition',
    category: 'military',
    minDay: 6,
    isEligible: (ctx) =>
      ctx.playerId === 'poland' ||
      ctx.playerId === 'benelux' ||
      ctx.playerId === 'balkans' ||
      ctx.playerId === 'nordic' ||
      ctx.playerId === 'finland' ||
      ctx.playerId === 'greece' ||
      ctx.playerId === 'portugal' ||
      ctx.playerId === 'asian_pact' ||
      ctx.playerId === 'african_union',
    build: () => ({
      id: '',
      templateId: 'ev_nation_regional_coalition',
      category: 'military',
      title: 'Regional Defense Coordination',
      ruTitle: 'Координация штабов обороны',
      description:
        'Military staff warn that great-power rivalries surround our borders. Rapid bunker networks or emergency mobilization can secure our independence.',
      ruDescription:
        'Штаб предупреждает о давлении великих держав у наших границ. Мы можем срочно укрепить рубежи или расширить мобилизацию.',
      highlightTag: 'National Survival',
      ruHighlightTag: 'Оборона суверенитета',
      options: [
        {
          id: 'coalition_bunkers',
          label: 'Prepare Deep Defense Fortifications',
          ruLabel: 'Подготовить глубокие укрепления',
          effectSummary: '+8% Defense · +1 Fort Level · -35 Supplies',
          ruEffectSummary: '+8% Оборона · +1 Ур. укреплений · -35 Снабж.',
          tone: 'sky',
          suppliesDelta: -35,
          buildBonus: { kind: 'fort' },
          modifierDeltas: { defenseBonus: 0.08 },
        },
        {
          id: 'coalition_levy',
          label: 'Launch Citizen Reserve Drive',
          ruLabel: 'Провести призыв ополчения',
          effectSummary: '+750 Manpower · +15 CP',
          ruEffectSummary: '+750 Людей · +15 ОК',
          tone: 'emerald',
          manpowerDelta: 750,
          cpDelta: 15,
        },
      ],
    }),
  },
  {
    templateId: 'ev_black_market_syndicate',
    category: 'internal',
    minDay: 11,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_black_market_syndicate',
      category: 'internal',
      title: 'Shadow Procurement Syndicate',
      ruTitle: 'Теневой синдикат снабжения',
      description:
        'Smuggling rings offer emergency war stocks off the books—at the cost of rampant profiteering—while police request authority to raid their warehouses.',
      ruDescription:
        'Контрабандисты предлагают срочно поставить дефицитное сырьё в обход таможни, но полиция требует санкцию на зачистку теневых складов.',
      highlightTag: 'Internal Security',
      ruHighlightTag: 'Внутренняя безопасность',
      options: [
        {
          id: 'syndicate_tolerate',
          label: 'Buy Off-Book Contraband Stocks',
          ruLabel: 'Закупить груз у контрабандистов',
          effectSummary: '+155 Supplies · -4% Stability · Spirit: Black-Market Profiteering (-10% Output, 30d)',
          ruEffectSummary: '+155 Снабж. · -4% Стаб. · Дух: Спекуляция (-10% Выпуск, 30д)',
          tone: 'rose',
          suppliesDelta: 155,
          stabilityDelta: -4,
          grantSpirit: {
            id: 'ev_black_market',
            name: 'Black-Market Profiteering',
            ruName: 'Расцвет чёрного рынка',
            polarity: 'negative',
            source: 'event',
            sourceLabel: 'Shadow Procurement Syndicate',
            effectSummary: '-10% Factory Output · -10% Manpower Growth',
            ruEffectSummary: '-10% Выпуск фабрик · -10% Рост призыва',
            description: 'Speculators siphon factory tooling and evade conscription boards until order is restored.',
            ruDescription: 'Дельцы растаскивают заводские материалы и помогают уклоняться от призыва.',
            durationDays: 30,
            modifierDeltas: { factoryOutput: -0.10, manpowerGrowthMod: -0.10 },
          },
        },
        {
          id: 'syndicate_crackdown',
          label: 'Audit Depots & Crush Profiteers',
          ruLabel: 'Разгромить спекулянтов и провести ревизию',
          effectSummary: '-35 Supplies · +5% Stability · +12 CP · Spirit: Depot Discipline (25d)',
          ruEffectSummary: '-35 Снабж. · +5% Стаб. · +12 ОК · Дух: Порядок в тылу (25д)',
          tone: 'emerald',
          suppliesDelta: -35,
          cpDelta: 12,
          stabilityDelta: 5,
          removeSpiritIds: ['ev_black_market'],
          grantSpirit: {
            id: 'ev_depot_discipline',
            name: 'Anti-Smuggling Discipline',
            ruName: 'Тыловая дисциплина',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'Shadow Procurement Syndicate',
            effectSummary: '+8% Factory Output · +0.4 Daily CP',
            ruEffectSummary: '+8% Выпуск фабрик · +0.4 ОК/день',
            description: 'Strict quartermaster audits cut waste across railheads and munitions plants.',
            ruDescription: 'Жёсткие проверки интендантов пресекли хищения на складах и фабриках.',
            durationDays: 25,
            modifierDeltas: { factoryOutput: 0.08, commandPointsDaily: 0.4 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_harsh_winter_front',
    category: 'military',
    minDay: 18,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_harsh_winter_front',
      category: 'military',
      title: 'Severe Frost Wave Strikes Fronts',
      ruTitle: 'Резкие заморозки на фронте',
      description:
        'An early cold snap freezes supply roads and exposes forward garrisons. Quartermasters need funds for winter kits or troops will suffer.',
      ruDescription:
        'Ранние морозы сковали дороги и ударили по передовым частям. Интенданты просят ресурсы на зимнее обмундирование.',
      highlightTag: 'Weather Advisory',
      ruHighlightTag: 'Погодная сводка',
      options: [
        {
          id: 'winter_kits',
          label: 'Issue Winter Kits & Heated Dugouts',
          ruLabel: 'Выдать зимние комплекты и обогрев',
          effectSummary: '-60 Supplies · +3% Stability · Spirit: Winterized Dugouts (+10% Def, 30d)',
          ruEffectSummary: '-60 Снабж. · +3% Стаб. · Дух: Зимние укрепления (+10% Обор., 30д)',
          tone: 'sky',
          suppliesDelta: -60,
          stabilityDelta: 3,
          grantSpirit: {
            id: 'ev_winter_dugouts',
            name: 'Winterized Field Lines',
            ruName: 'Зимняя подготовка войск',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'Severe Frost Wave',
            effectSummary: '+10% Defense · +6% Casualty Reduction',
            ruEffectSummary: '+10% Оборона · +6% Снижение потерь',
            description: 'Insulated bunkers and winter coats keep defending divisions battle-ready in sub-zero weather.',
            ruDescription: 'Утеплённые блиндажи и полушубки сохраняют боеспособность гарнизонов в стужу.',
            durationDays: 30,
            modifierDeltas: { defenseBonus: 0.10, casualtyReduction: 0.06 },
          },
        },
        {
          id: 'winter_save_stocks',
          label: 'Conserve Supplies & Endure the Cold',
          ruLabel: 'Сэкономить склады — перетерпеть стужу',
          effectSummary: '+20 CP · Spirit: Frostbite Attrition (-10% March, -8% Losses, 25d)',
          ruEffectSummary: '+20 ОК · Дух: Обморожение (-10% Марш, +8% Потери, 25д)',
          tone: 'rose',
          cpDelta: 20,
          grantSpirit: {
            id: 'ev_frostbite_attrition',
            name: 'Frostbite Attrition',
            ruName: 'Морозное истощение',
            polarity: 'negative',
            source: 'event',
            sourceLabel: 'Severe Frost Wave',
            effectSummary: '-10% March Speed · -8% Casualty Reduction',
            ruEffectSummary: '-10% Скорость марша · +8% Потери в бою',
            description: 'Iced engines and frostbite slow column marches and raise non-combat losses.',
            ruDescription: 'Обледенение техники и обморожения замедляют марши и увеличивают потери.',
            durationDays: 25,
            modifierDeltas: { marchSpeedMod: -0.10, casualtyReduction: -0.08 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_civic_rationing_decree',
    category: 'economy',
    minDay: 15,
    isEligible: () => true,
    build: () => ({
      id: '',
      templateId: 'ev_civic_rationing_decree',
      category: 'economy',
      title: 'National Rationing & Morale Decree',
      ruTitle: 'Указ о нормировании и духе тыла',
      description:
        'Economic ministers propose strict consumer rationing to swell military deliveries, while civic leaders urge morale subsidies instead.',
      ruDescription:
        'Министры экономики предлагают жёсткие карточки ради поставок армии, а общественные деятели просят поддержать настроение граждан.',
      highlightTag: 'Cabinet Policy',
      ruHighlightTag: 'Политика кабинета',
      options: [
        {
          id: 'decree_rationing',
          label: 'Enforce Strict Wartime Rationing',
          ruLabel: 'Ввести жёсткое нормирование тыла',
          effectSummary: '+95 Supplies · -3% Stability · Spirit: Austerity Rationing (35d)',
          ruEffectSummary: '+95 Снабж. · -3% Стаб. · Дух: Жёсткое нормирование (35д)',
          tone: 'amber',
          suppliesDelta: 95,
          stabilityDelta: -3,
          grantSpirit: {
            id: 'ev_austerity_rationing',
            name: 'Austerity Rationing',
            ruName: 'Режим строгой экономии',
            polarity: 'mixed',
            source: 'event',
            sourceLabel: 'National Rationing Decree',
            effectSummary: '+12% Factory Output · -10% Manpower Growth',
            ruEffectSummary: '+12% Выпуск фабрик · -10% Рост призыва',
            description: 'Diverting consumer goods boosts armaments output at the price of weary families.',
            ruDescription: 'Ограничение потребления расширяет выпуск оружия, но снижает приток добровольцев.',
            durationDays: 35,
            modifierDeltas: { factoryOutput: 0.12, manpowerGrowthMod: -0.10 },
          },
        },
        {
          id: 'decree_morale',
          label: 'Fund Patriotic Home-Front Relief',
          ruLabel: 'Усилить продовольственную помощь тылу',
          effectSummary: '-45 Supplies · +6% Stability · Spirit: Patriotic Unity (35d)',
          ruEffectSummary: '-45 Снабж. · +6% Стаб. · Дух: Патриотическое единство (35д)',
          tone: 'emerald',
          suppliesDelta: -45,
          stabilityDelta: 6,
          grantSpirit: {
            id: 'ev_patriotic_unity',
            name: 'Patriotic Unity',
            ruName: 'Патриотическое единство',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'National Rationing Decree',
            effectSummary: '+14% Manpower Growth · +0.5 Daily CP',
            ruEffectSummary: '+14% Рост призыва · +0.5 ОК/день',
            description: 'Generous civic stipends rally public enthusiasm and swell recruitment queues.',
            ruDescription: 'Забота о семьях фронтовиков укрепляет авторитет штаба и ускоряет призыв.',
            durationDays: 35,
            modifierDeltas: { manpowerGrowthMod: 0.14, commandPointsDaily: 0.5 },
          },
        },
      ],
    }),
  },
  {
    templateId: 'ev_emergency_reform_congress',
    category: 'internal',
    minDay: 20,
    isEligible: () => true,
    build: (ctx) => {
      const player = ctx.state.nations[ctx.playerId];
      const negSpirit = player.spirits.find(
        (s) => s.polarity === 'negative' && s.id !== 'puppet_subject'
      );
      const cureLabelEn = negSpirit
        ? `Purges "${negSpirit.name}" · -45 Supplies · -15 CP · Spirit: National Revival (35d)`
        : '-45 Supplies · -15 CP · +6% Stability · Spirit: National Revival (35d)';
      const cureLabelRu = negSpirit
        ? `Снимает негативный дух · -45 Снабж. · -15 ОК · Дух: Возрождение державы (35д)`
        : '-45 Снабж. · -15 ОК · +6% Стаб. · Дух: Возрождение державы (35д)';
      return {
        id: '',
        templateId: 'ev_emergency_reform_congress',
        category: 'internal',
        title: 'Extraordinary National Reform Congress',
        ruTitle: 'Чрезвычайный съезд государственных реформ',
        description:
          'Cabinet reformers propose sweeping administrative reorganization to purge systemic weaknesses, while generals push for centralized military command.',
        ruDescription:
          'Реформаторы предлагают глубокую перестройку госаппарата для преодоления кризисов, а генералитет настаивает на передаче полномочий ставке.',
        highlightTag: 'State Reform',
        ruHighlightTag: 'Государственная реформа',
        options: [
          {
            id: 'congress_reform',
            label: 'Enact Sweeping Cabinet Reforms',
            ruLabel: 'Провести коренную реформу кабинета',
            effectSummary: cureLabelEn,
            ruEffectSummary: cureLabelRu,
            tone: 'emerald',
            suppliesDelta: -45,
            cpDelta: -15,
            stabilityDelta: 6,
            removeSpiritIds: negSpirit ? [negSpirit.id] : undefined,
            grantSpirit: {
              id: 'ev_national_revival',
              name: 'National Institutional Revival',
              ruName: 'Институциональный подъём',
              polarity: 'positive',
              source: 'event',
              sourceLabel: 'Extraordinary Reform Congress',
              effectSummary: '+10% Factory Output · +8% Defense',
              ruEffectSummary: '+10% Выпуск фабрик · +8% Оборона',
              description: 'Streamlined ministries coordinate logistics, civil defense, and recruitment seamlessly.',
              ruDescription: 'Обновлённые министерства слаженно ведут экономику, тыл и оборону страны.',
              durationDays: 35,
              modifierDeltas: { factoryOutput: 0.10, defenseBonus: 0.08 },
            },
          },
          {
            id: 'congress_junta',
            label: 'Empower Supreme Military Directorate',
            ruLabel: 'Передать полномочия военному совету',
            effectSummary: '+22 CP · +450 Manpower · -5% Stability · Spirit: Military Junta (30d)',
            ruEffectSummary: '+22 ОК · +450 Людей · -5% Стаб. · Дух: Военный директорат (30д)',
            tone: 'amber',
            cpDelta: 22,
            manpowerDelta: 450,
            stabilityDelta: -5,
            grantSpirit: {
              id: 'ev_military_junta',
              name: 'Emergency Military Directorate',
              ruName: 'Военный директорат',
              polarity: 'mixed',
              source: 'event',
              sourceLabel: 'Extraordinary Reform Congress',
              effectSummary: '+10% Breakthrough · -10% Training Time · -8% Factory Output',
              ruEffectSummary: '+10% Прорыв · -10% Обучение · -8% Выпуск фабрик',
              description: 'Generals accelerate offensive planning and troop drills at the expense of civilian output.',
              ruDescription: 'Ставка ускоряет подготовку войск и штурмов, но гражданское производство буксует.',
              durationDays: 30,
              modifierDeltas: { breakthroughBonus: 0.10, trainingSpeedMod: -0.10, factoryOutput: -0.08 },
            },
          },
        ],
      };
    },
  },
  {
    templateId: 'ev_admiralty_gambit',
    category: 'military',
    minDay: 14,
    isEligible: (ctx) =>
      Object.values(ctx.state.provinces).some(
        (p) => p.ownerId === ctx.playerId && (p.terrain === 'coastal' || p.seaCrossings.length > 0)
      ),
    build: () => ({
      id: '',
      templateId: 'ev_admiralty_gambit',
      category: 'military',
      title: 'Admiralty Fleet & Coastal Logistics Gambit',
      ruTitle: 'Морской гамбит адмиралтейства',
      description:
        'Port commanders debate requisitioning merchant hulls to rush industrial cargoes or running live-fire coastal gunnery exercises.',
      ruDescription:
        'Командование портов спорит: мобилизовать торговые суда для снабжения или провести крупные учебные стрельбы береговой артиллерии.',
      highlightTag: 'Naval Readiness',
      ruHighlightTag: 'Готовность флота',
      options: [
        {
          id: 'gambit_merchant',
          label: 'Requisition Merchant Fleet Convoys',
          ruLabel: 'Мобилизовать торговые конвои',
          effectSummary: '+85 Supplies · Spirit: Requisitioned Convoys (+8% Output, -6% March, 30d)',
          ruEffectSummary: '+85 Снабж. · Дух: Мобилизация судов (+8% Выпуск, -6% Марш, 30д)',
          tone: 'amber',
          suppliesDelta: 85,
          grantSpirit: {
            id: 'ev_merchant_convoys',
            name: 'Requisitioned Merchant Convoys',
            ruName: 'Мобилизованные конвои',
            polarity: 'mixed',
            source: 'event',
            sourceLabel: 'Admiralty Gambit',
            effectSummary: '+8% Factory Output · -6% March Speed',
            ruEffectSummary: '+8% Выпуск фабрик · -6% Скорость марша',
            description: 'Coastal freighters haul raw ore to arms factories while inland rails absorb rerouted traffic.',
            ruDescription: 'Торговые суда везут сырьё для заводов, временно перегружая наземные пути.',
            durationDays: 30,
            modifierDeltas: { factoryOutput: 0.08, marchSpeedMod: -0.06 },
          },
        },
        {
          id: 'gambit_gunnery',
          label: 'Conduct Live Coastal Gunnery Drills',
          ruLabel: 'Провести учения береговой артиллерии',
          effectSummary: '-35 Supplies · +10 CP · Spirit: Coastal Gunnery Mastery (30d)',
          ruEffectSummary: '-35 Снабж. · +10 ОК · Дух: Береговая артиллерия (30д)',
          tone: 'sky',
          suppliesDelta: -35,
          cpDelta: 10,
          grantSpirit: {
            id: 'ev_coastal_gunnery',
            name: 'Coastal Gunnery Mastery',
            ruName: 'Мастерство береговых батарей',
            polarity: 'positive',
            source: 'event',
            sourceLabel: 'Admiralty Gambit',
            effectSummary: '+10% Artillery Support · +20% Crossing Reduction',
            ruEffectSummary: '+10% Артподдержка · +20% Снижение штрафа десанта',
            description: 'Coordinated fire-control drills sharpen shore bombardment and amphibious landings.',
            ruDescription: 'Согласованные учения флота и батарей усиливают артиллерию и морские десанты.',
            durationDays: 30,
            modifierDeltas: { artillerySupport: 0.10, crossingPenaltyReduction: 0.20 },
          },
        },
      ],
    }),
  },
];

export function pickEligibleMiniEvent(
  state: GameState,
  createEventId: () => string
): ActiveMiniEvent | null {
  const playerId = state.playerNationId;
  const neighbors = getNeighborNations(state, playerId);
  const activeWars = (Object.keys(state.nations) as NationId[]).filter(
    (oid) => oid !== playerId && !state.nations[oid].eliminated && getRel(state, playerId, oid).status === 'war'
  );
  const peaceNeighbors = neighbors.filter((nid) => getRel(state, playerId, nid).status === 'peace');
  const hostileNeighbors = neighbors.filter(
    (nid) => getRel(state, playerId, nid).status === 'peace' && getRel(state, playerId, nid).opinion < 0
  );
  const ownedProvsCount = Object.values(state.provinces).filter((p) => p.ownerId === playerId).length;

  const ctx: MiniEventContext = {
    state,
    playerId,
    activeWars,
    peaceNeighbors,
    hostileNeighbors,
    ownedProvsCount,
  };

  const triggeredSet = new Set(state.triggeredMiniEventIds || []);
  const candidates = MINI_EVENT_BLUEPRINTS.filter(
    (bp) => !triggeredSet.has(bp.templateId) && state.day >= bp.minDay && bp.isEligible(ctx)
  );

  if (candidates.length === 0) return null;

  // Prefer nation-flavored event early if eligible, otherwise pick randomly with slight weighting
  const nationSpecific = candidates.filter((bp) => bp.templateId.startsWith('ev_nation_'));
  const pool =
    nationSpecific.length > 0 && Math.random() < 0.65 ? nationSpecific : candidates;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const eventId = createEventId();
  const built = chosen.build(ctx, eventId);
  return {
    ...built,
    id: eventId,
  };
}
