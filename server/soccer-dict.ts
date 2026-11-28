import type { SoccerLeagueKey, SoccerStandingZone } from '../src/types/soccer';

export interface SoccerLeagueDef {
  key: SoccerLeagueKey;
  espnSlug: string;
  espnLeagueId: string;
  nameCn: string;
  shortCn: string;
  subCn: string;
  accentColor: string;
}

export const SOCCER_LEAGUES: Record<SoccerLeagueKey, SoccerLeagueDef> = {
  ucl: {
    key: 'ucl',
    espnSlug: 'uefa.champions',
    espnLeagueId: '775',
    nameCn: '欧洲冠军联赛',
    shortCn: '欧冠',
    subCn: '36队瑞士轮 · 淘汰赛',
    accentColor: '#3b82f6',
  },
  epl: {
    key: 'epl',
    espnSlug: 'eng.1',
    espnLeagueId: '700',
    nameCn: '英格兰超级联赛',
    shortCn: '英超',
    subCn: 'Premier League',
    accentColor: '#7c3aed',
  },
  laliga: {
    key: 'laliga',
    espnSlug: 'esp.1',
    espnLeagueId: '740',
    nameCn: '西班牙甲级联赛',
    shortCn: '西甲',
    subCn: 'LALIGA',
    accentColor: '#ef4444',
  },
  seriea: {
    key: 'seriea',
    espnSlug: 'ita.1',
    espnLeagueId: '730',
    nameCn: '意大利甲级联赛',
    shortCn: '意甲',
    subCn: 'Serie A',
    accentColor: '#0284c7',
  },
  bundesliga: {
    key: 'bundesliga',
    espnSlug: 'ger.1',
    espnLeagueId: '720',
    nameCn: '德国甲级联赛',
    shortCn: '德甲',
    subCn: 'Bundesliga',
    accentColor: '#dc2626',
  },
  ligue1: {
    key: 'ligue1',
    espnSlug: 'fra.1',
    espnLeagueId: '710',
    nameCn: '法国甲级联赛',
    shortCn: '法甲',
    subCn: 'Ligue 1',
    accentColor: '#2563eb',
  },
};

export const SOCCER_LEAGUE_ORDER: SoccerLeagueKey[] = [
  'ucl',
  'epl',
  'laliga',
  'seriea',
  'bundesliga',
  'ligue1',
];

const BY_ESPN_ID: Record<string, SoccerLeagueDef> = {};
const BY_ESPN_SLUG: Record<string, SoccerLeagueDef> = {};
for (const def of Object.values(SOCCER_LEAGUES)) {
  BY_ESPN_ID[def.espnLeagueId] = def;
  BY_ESPN_SLUG[def.espnSlug] = def;
}

export function resolveLeagueByUidOrSlug(
  uid?: string,
  slug?: string,
  rawName?: string
): { key: SoccerLeagueKey | 'other'; espnSlug: string; nameCn: string; shortCn: string } {
  if (uid) {
    const m = uid.match(/~l:(\d+)/);
    if (m && BY_ESPN_ID[m[1]]) {
      const d = BY_ESPN_ID[m[1]];
      return { key: d.key, espnSlug: d.espnSlug, nameCn: d.nameCn, shortCn: d.shortCn };
    }
  }
  const cleanSlug = (slug || '').toLowerCase();
  if (BY_ESPN_SLUG[cleanSlug]) {
    const d = BY_ESPN_SLUG[cleanSlug];
    return { key: d.key, espnSlug: d.espnSlug, nameCn: d.nameCn, shortCn: d.shortCn };
  }
  for (const d of Object.values(SOCCER_LEAGUES)) {
    if (cleanSlug.includes(d.espnSlug)) {
      return { key: d.key, espnSlug: d.espnSlug, nameCn: d.nameCn, shortCn: d.shortCn };
    }
  }
  const label = translateCompetitionNameCn(rawName || slug || '');
  return {
    key: 'other',
    espnSlug: cleanSlug || 'all',
    nameCn: label,
    shortCn: label,
  };
}

export function translateCompetitionNameCn(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '足球赛事';
  if (/champions league/i.test(s)) return '欧冠';
  if (/europa league/i.test(s)) return '欧联杯';
  if (/conference league/i.test(s)) return '欧协联';
  if (/uefa super cup/i.test(s)) return '欧超杯';
  if (/premier league/i.test(s)) return '英超';
  if (/laliga|la liga|primera divisi/i.test(s)) return '西甲';
  if (/serie a/i.test(s)) return '意甲';
  if (/bundesliga/i.test(s)) return '德甲';
  if (/ligue 1/i.test(s)) return '法甲';
  if (/fa cup/i.test(s)) return '足总杯';
  if (/carabao|efl cup|league cup/i.test(s)) return '英联杯';
  if (/community shield/i.test(s)) return '社区盾';
  if (/copa del rey/i.test(s)) return '国王杯';
  if (/supercopa/i.test(s)) return '西超杯';
  if (/coppa italia/i.test(s)) return '意杯';
  if (/supercoppa/i.test(s)) return '意超杯';
  if (/dfb-pokal|german cup/i.test(s)) return '德国杯';
  if (/dfl-supercup/i.test(s)) return '德超杯';
  if (/coupe de france|french cup/i.test(s)) return '法国杯';
  if (/troph[eé]e des champions/i.test(s)) return '法超杯';
  if (/club world cup/i.test(s)) return '世俱杯';
  if (/friendly/i.test(s)) return '热身赛';
  return s.replace(/^\d{4}-\d{2,4}\s+/, '');
}

export function translateSoccerStageNoteCn(rawHeadline?: string, leg?: number): string | undefined {
  const h = (rawHeadline || '').trim();
  let stage = '';
  if (/league phase/i.test(h)) stage = '瑞士轮';
  else if (/knockout.*playoff/i.test(h)) stage = '淘汰赛附加赛';
  else if (/round of 16|rd of 16/i.test(h)) stage = '1/8决赛';
  else if (/quarterfinal|quarter-final/i.test(h)) stage = '1/4决赛';
  else if (/semifinal|semi-final/i.test(h)) stage = '半决赛';
  else if (/\bfinal\b/i.test(h)) stage = '决赛';
  else if (/matchday\s*(\d+)/i.test(h)) {
    const m = h.match(/matchday\s*(\d+)/i);
    if (m) stage = `第${m[1]}轮`;
  }
  if (leg === 1) stage = stage ? `${stage} · 首回合` : '首回合';
  else if (leg === 2) stage = stage ? `${stage} · 次回合` : '次回合';
  return stage || undefined;
}

export interface SoccerClubMeta {
  nameCn: string;
  fullNameCn: string;
  color: string;
}

// Keyed by ESPN Soccer Team ID for 100% collision-free lookup across all leagues
export const SOCCER_CLUBS_BY_ID: Record<string, SoccerClubMeta> = {
  // === Premier League & English Clubs ===
  '359': { nameCn: '阿森纳', fullNameCn: '阿森纳', color: '#EF0107' },
  '382': { nameCn: '曼城', fullNameCn: '曼彻斯特城', color: '#6CABDD' },
  '364': { nameCn: '利物浦', fullNameCn: '利物浦', color: '#C8102E' },
  '363': { nameCn: '切尔西', fullNameCn: '切尔西', color: '#034694' },
  '360': { nameCn: '曼联', fullNameCn: '曼彻斯特联', color: '#DA291C' },
  '367': { nameCn: '热刺', fullNameCn: '托特纳姆热刺', color: '#132257' },
  '361': { nameCn: '纽卡斯尔', fullNameCn: '纽卡斯尔联', color: '#241F20' },
  '362': { nameCn: '维拉', fullNameCn: '阿斯顿维拉', color: '#670E36' },
  '331': { nameCn: '布莱顿', fullNameCn: '布莱顿', color: '#0057B8' },
  '349': { nameCn: '伯恩茅斯', fullNameCn: '伯恩茅斯', color: '#B50E12' },
  '337': { nameCn: '布伦特福德', fullNameCn: '布伦特福德', color: '#E30613' },
  '357': { nameCn: '利兹联', fullNameCn: '利兹联', color: '#1D428A' },
  '368': { nameCn: '埃弗顿', fullNameCn: '埃弗顿', color: '#003399' },
  '306': { nameCn: '赫尔城', fullNameCn: '赫尔城', color: '#F5A12D' },
  '393': { nameCn: '诺丁汉森林', fullNameCn: '诺丁汉森林', color: '#DD0000' },
  '388': { nameCn: '考文垂', fullNameCn: '考文垂城', color: '#0593D0' },
  '370': { nameCn: '富勒姆', fullNameCn: '富勒姆', color: '#3F3F46' },
  '373': { nameCn: '伊普斯维奇', fullNameCn: '伊普斯维奇', color: '#3A64A3' },
  '366': { nameCn: '桑德兰', fullNameCn: '桑德兰', color: '#EB172B' },
  '384': { nameCn: '水晶宫', fullNameCn: '水晶宫', color: '#1B458F' },
  '371': { nameCn: '西汉姆联', fullNameCn: '西汉姆联', color: '#7A263A' },
  '380': { nameCn: '狼队', fullNameCn: '伍尔弗汉普顿流浪者', color: '#FDB913' },
  '375': { nameCn: '莱斯特城', fullNameCn: '莱斯特城', color: '#003090' },
  '376': { nameCn: '南安普顿', fullNameCn: '南安普顿', color: '#D71920' },
  '379': { nameCn: '伯恩利', fullNameCn: '伯恩利', color: '#6C1D45' },
  '398': { nameCn: '谢菲联', fullNameCn: '谢菲尔德联', color: '#EE2737' },

  // === LaLiga & Spanish Clubs ===
  '86': { nameCn: '皇马', fullNameCn: '皇家马德里', color: '#4F46E5' },
  '83': { nameCn: '巴萨', fullNameCn: '巴塞罗那', color: '#A50044' },
  '1068': { nameCn: '马竞', fullNameCn: '马德里竞技', color: '#CB3524' },
  '244': { nameCn: '贝蒂斯', fullNameCn: '皇家贝蒂斯', color: '#0BB363' },
  '89': { nameCn: '皇家社会', fullNameCn: '皇家社会', color: '#0067B1' },
  '87': { nameCn: '桑坦德竞技', fullNameCn: '桑坦德竞技', color: '#008D36' },
  '243': { nameCn: '塞维利亚', fullNameCn: '塞维利亚', color: '#D4021D' },
  '93': { nameCn: '毕尔巴鄂', fullNameCn: '毕尔巴鄂竞技', color: '#EE2523' },
  '96': { nameCn: '阿拉维斯', fullNameCn: '阿拉维斯', color: '#0056A3' },
  '102': { nameCn: '比利亚雷亚尔', fullNameCn: '比利亚雷亚尔', color: '#EAB308' },
  '88': { nameCn: '西班牙人', fullNameCn: '皇家西班牙人', color: '#007FC8' },
  '90': { nameCn: '拉科鲁尼亚', fullNameCn: '拉科鲁尼亚', color: '#0055A5' },
  '97': { nameCn: '奥萨苏纳', fullNameCn: '奥萨苏纳', color: '#D91A2A' },
  '85': { nameCn: '塞尔塔', fullNameCn: '维戈塞尔塔', color: '#8AC3EE' },
  '1538': { nameCn: '莱万特', fullNameCn: '莱万特', color: '#004B9B' },
  '101': { nameCn: '巴列卡诺', fullNameCn: '巴列卡诺闪电', color: '#E53027' },
  '94': { nameCn: '瓦伦西亚', fullNameCn: '瓦伦西亚', color: '#F97316' },
  '2922': { nameCn: '赫塔费', fullNameCn: '赫塔费', color: '#005999' },
  '3751': { nameCn: '埃尔切', fullNameCn: '埃尔切', color: '#00843D' },
  '99': { nameCn: '马拉加', fullNameCn: '马拉加', color: '#009EE3' },
  '9812': { nameCn: '赫罗纳', fullNameCn: '赫罗纳', color: '#CC0000' },
  '84': { nameCn: '马略卡', fullNameCn: '皇家马略卡', color: '#E20613' },
  '98': { nameCn: '拉斯帕尔马斯', fullNameCn: '拉斯帕尔马斯', color: '#F59E0B' },
  '95': { nameCn: '巴拉多利德', fullNameCn: '皇家巴拉多利德', color: '#692985' },

  // === Serie A & Italian Clubs ===
  '110': { nameCn: '国米', fullNameCn: '国际米兰', color: '#010E80' },
  '103': { nameCn: 'AC米兰', fullNameCn: 'AC米兰', color: '#FB090B' },
  '111': { nameCn: '尤文图斯', fullNameCn: '尤文图斯', color: '#27272A' },
  '114': { nameCn: '那不勒斯', fullNameCn: '那不勒斯', color: '#12A0D7' },
  '104': { nameCn: '罗马', fullNameCn: '罗马', color: '#8E1F2F' },
  '112': { nameCn: '拉齐奥', fullNameCn: '拉齐奥', color: '#87D8F7' },
  '105': { nameCn: '亚特兰大', fullNameCn: '亚特兰大', color: '#1E71B8' },
  '109': { nameCn: '佛罗伦萨', fullNameCn: '佛罗伦萨', color: '#5F259F' },
  '107': { nameCn: '博洛尼亚', fullNameCn: '博洛尼亚', color: '#1A2F48' },
  '2572': { nameCn: '科莫', fullNameCn: '科莫1907', color: '#00539C' },
  '4057': { nameCn: '弗罗西诺内', fullNameCn: '弗罗西诺内', color: '#F59E0B' },
  '3263': { nameCn: '热那亚', fullNameCn: '热那亚', color: '#AD1919' },
  '2925': { nameCn: '卡利亚里', fullNameCn: '卡利亚里', color: '#A50021' },
  '239': { nameCn: '都灵', fullNameCn: '都灵', color: '#8A1E03' },
  '4007': { nameCn: '蒙扎', fullNameCn: '蒙扎', color: '#E30613' },
  '113': { nameCn: '莱切', fullNameCn: '莱切', color: '#D97706' },
  '115': { nameCn: '帕尔马', fullNameCn: '帕尔马', color: '#1B4394' },
  '3997': { nameCn: '萨索洛', fullNameCn: '萨索洛', color: '#00A752' },
  '17530': { nameCn: '威尼斯', fullNameCn: '威尼斯', color: '#EA580C' },
  '118': { nameCn: '乌迪内斯', fullNameCn: '乌迪内斯', color: '#3F3F46' },
  '119': { nameCn: '维罗纳', fullNameCn: '维罗纳', color: '#003399' },
  '2574': { nameCn: '恩波利', fullNameCn: '恩波利', color: '#00579C' },

  // === Bundesliga & German Clubs ===
  '132': { nameCn: '拜仁', fullNameCn: '拜仁慕尼黑', color: '#DC052D' },
  '124': { nameCn: '多特蒙德', fullNameCn: '多特蒙德', color: '#EAB308' },
  '131': { nameCn: '勒沃库森', fullNameCn: '拜耳勒沃库森', color: '#E32221' },
  '11420': { nameCn: '莱比锡', fullNameCn: 'RB莱比锡', color: '#DD0741' },
  '134': { nameCn: '斯图加特', fullNameCn: '斯图加特', color: '#E32219' },
  '125': { nameCn: '法兰克福', fullNameCn: '法兰克福', color: '#E1000F' },
  '126': { nameCn: '弗赖堡', fullNameCn: '弗赖堡', color: '#DC2626' },
  '137': { nameCn: '不莱梅', fullNameCn: '云达不莱梅', color: '#1D9053' },
  '10388': { nameCn: '埃弗斯堡', fullNameCn: '埃弗斯堡', color: '#2563EB' },
  '3841': { nameCn: '奥格斯堡', fullNameCn: '奥格斯堡', color: '#BA3733' },
  '7911': { nameCn: '霍芬海姆', fullNameCn: '霍芬海姆', color: '#1C63B7' },
  '127': { nameCn: '汉堡', fullNameCn: '汉堡', color: '#0A3F86' },
  '2950': { nameCn: '美因茨', fullNameCn: '美因茨05', color: '#C3141E' },
  '122': { nameCn: '科隆', fullNameCn: '科隆', color: '#ED1C24' },
  '3307': { nameCn: '帕德博恩', fullNameCn: '帕德博恩07', color: '#005CA9' },
  '133': { nameCn: '沙尔克04', fullNameCn: '沙尔克04', color: '#004D9D' },
  '598': { nameCn: '柏林联合', fullNameCn: '柏林联合', color: '#EB1923' },
  '268': { nameCn: '门兴', fullNameCn: '门兴格拉德巴赫', color: '#10B981' },
  '138': { nameCn: '沃尔夫斯堡', fullNameCn: '沃尔夫斯堡', color: '#65B32E' },
  '121': { nameCn: '波鸿', fullNameCn: '波鸿', color: '#005CA9' },
  '270': { nameCn: '圣保利', fullNameCn: '圣保利', color: '#624839' },
  '6418': { nameCn: '海登海姆', fullNameCn: '海登海姆', color: '#E2001A' },

  // === Ligue 1 & French Clubs ===
  '160': { nameCn: '巴黎', fullNameCn: '巴黎圣日耳曼', color: '#004170' },
  '174': { nameCn: '摩纳哥', fullNameCn: '摩纳哥', color: '#E51B24' },
  '176': { nameCn: '马赛', fullNameCn: '马赛', color: '#2FAEE0' },
  '166': { nameCn: '里尔', fullNameCn: '里尔', color: '#E01E13' },
  '167': { nameCn: '里昂', fullNameCn: '里昂', color: '#14387F' },
  '2502': { nameCn: '尼斯', fullNameCn: '尼斯', color: '#CC0000' },
  '175': { nameCn: '朗斯', fullNameCn: '朗斯', color: '#EC1C24' },
  '6997': { nameCn: '布雷斯特', fullNameCn: '布雷斯特', color: '#E30613' },
  '169': { nameCn: '雷恩', fullNameCn: '雷恩', color: '#E4002B' },
  '6851': { nameCn: '巴黎FC', fullNameCn: '巴黎FC', color: '#1E3A8A' },
  '273': { nameCn: '洛里昂', fullNameCn: '洛里昂', color: '#F56400' },
  '179': { nameCn: '图卢兹', fullNameCn: '图卢兹', color: '#5F259F' },
  '2697': { nameCn: '勒芒', fullNameCn: '勒芒', color: '#DC2626' },
  '170': { nameCn: '特鲁瓦', fullNameCn: '特鲁瓦', color: '#0055A4' },
  '172': { nameCn: '欧塞尔', fullNameCn: '欧塞尔', color: '#005CA9' },
  '180': { nameCn: '斯特拉斯堡', fullNameCn: '斯特拉斯堡', color: '#009FE3' },
  '7868': { nameCn: '昂热', fullNameCn: '昂热', color: '#3F3F46' },
  '3236': { nameCn: '勒阿弗尔', fullNameCn: '勒阿弗尔', color: '#009EE0' },
  '165': { nameCn: '南特', fullNameCn: '南特', color: '#EAB308' },
  '178': { nameCn: '圣埃蒂安', fullNameCn: '圣埃蒂安', color: '#009A44' },
  '182': { nameCn: '兰斯', fullNameCn: '兰斯', color: '#D71920' },
  '274': { nameCn: '蒙彼利埃', fullNameCn: '蒙彼利埃', color: '#00305B' },

  // === UEFA Champions League & Other European Clubs ===
  '2250': { nameCn: '葡萄牙体育', fullNameCn: '葡萄牙体育', color: '#008057' },
  '437': { nameCn: '波尔图', fullNameCn: '波尔图', color: '#00428C' },
  '1929': { nameCn: '本菲卡', fullNameCn: '本菲卡', color: '#E83030' },
  '139': { nameCn: '阿贾克斯', fullNameCn: '阿贾克斯', color: '#D2122E' },
  '148': { nameCn: '埃因霍温', fullNameCn: 'PSV埃因霍温', color: '#ED1C24' },
  '142': { nameCn: '费耶诺德', fullNameCn: '费耶诺德', color: '#E30613' },
  '570': { nameCn: '布鲁日', fullNameCn: '布鲁日', color: '#0066B3' },
  '432': { nameCn: '加拉塔萨雷', fullNameCn: '加拉塔萨雷', color: '#FDB912' },
  '436': { nameCn: '费内巴切', fullNameCn: '费内巴切', color: '#002D72' },
  '2980': { nameCn: '博德闪耀', fullNameCn: '博德闪耀', color: '#D97706' },
  '4411': { nameCn: '林茨', fullNameCn: 'LASK林茨', color: '#3F3F46' },
  '493': { nameCn: '顿涅茨克矿工', fullNameCn: '顿涅茨克矿工', color: '#F36C21' },
  '510': { nameCn: '维京', fullNameCn: '维京FK', color: '#002B5C' },
  '887': { nameCn: '雅典AEK', fullNameCn: '雅典AEK', color: '#D97706' },
  '21922': { nameCn: '萨巴赫', fullNameCn: '萨巴赫FK', color: '#EC4899' },
  '494': { nameCn: '布拉格斯拉维亚', fullNameCn: '布拉格斯拉维亚', color: '#E30613' },
  '521': { nameCn: '布拉迪斯拉发', fullNameCn: '布拉迪斯拉发斯拉夫人', color: '#009EE0' },
  '256': { nameCn: '凯尔特人', fullNameCn: '格拉斯哥凯尔特人', color: '#018749' },
  '257': { nameCn: '流浪者', fullNameCn: '格拉斯哥流浪者', color: '#1B458F' },
  '2790': { nameCn: '萨尔茨堡', fullNameCn: '萨尔茨堡红牛', color: '#DD0741' },
  '443': { nameCn: '布拉格斯巴达', fullNameCn: '布拉格斯巴达', color: '#AC162C' },
  '2994': { nameCn: '格拉茨风暴', fullNameCn: '格拉茨风暴', color: '#3F3F46' },
  '479': { nameCn: '萨格勒布迪纳摩', fullNameCn: '萨格勒布迪纳摩', color: '#005CA9' },
  '449': { nameCn: '贝尔格莱德红星', fullNameCn: '贝尔格莱德红星', color: '#E30613' },
  '189': { nameCn: '伯尔尼年轻人', fullNameCn: '伯尔尼年轻人', color: '#EAB308' },
};

const CLUB_NAME_FALLBACK: Record<string, string> = {
  'Real Madrid': '皇马',
  Barcelona: '巴萨',
  'Atlético Madrid': '马竞',
  'Atletico Madrid': '马竞',
  'Manchester City': '曼城',
  'Manchester United': '曼联',
  Liverpool: '利物浦',
  Arsenal: '阿森纳',
  Chelsea: '切尔西',
  'Tottenham Hotspur': '热刺',
  'Newcastle United': '纽卡斯尔',
  'Aston Villa': '维拉',
  'Bayern Munich': '拜仁',
  'Borussia Dortmund': '多特蒙德',
  'Bayer Leverkusen': '勒沃库森',
  'RB Leipzig': '莱比锡',
  Internazionale: '国米',
  'Inter Milan': '国米',
  'AC Milan': 'AC米兰',
  Juventus: '尤文图斯',
  Napoli: '那不勒斯',
  'AS Roma': '罗马',
  Lazio: '拉齐奥',
  Atalanta: '亚特兰大',
  'Paris Saint-Germain': '巴黎',
  'AS Monaco': '摩纳哥',
  Marseille: '马赛',
  Lyon: '里昂',
  Lille: '里尔',
};

function sanitizeClubColor(raw?: string): string {
  const clean = (raw || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#3b82f6';
  // Avoid pure white/near-white colors on light cards
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.88) return '#3b82f6';
  return `#${clean}`;
}

export function resolveSoccerClubMeta(
  id: string,
  displayName = '',
  shortName = '',
  abbr = '',
  rawColor = ''
): { abbr: string; nameCn: string; fullNameCn: string; color: string } {
  const hit = SOCCER_CLUBS_BY_ID[String(id)];
  if (hit) {
    return {
      abbr: (abbr || shortName || hit.nameCn).slice(0, 5).toUpperCase(),
      nameCn: hit.nameCn,
      fullNameCn: hit.fullNameCn,
      color: hit.color,
    };
  }
  const byName =
    CLUB_NAME_FALLBACK[displayName] || CLUB_NAME_FALLBACK[shortName] || '';
  const finalName = byName || shortName || displayName || abbr || '待定';
  return {
    abbr: (abbr || finalName.slice(0, 4)).toUpperCase(),
    nameCn: finalName,
    fullNameCn: byName || displayName || finalName,
    color: sanitizeClubColor(rawColor),
  };
}

export const SOCCER_PLAYER_CN_MAP: Record<string, string> = {
  // Global Superstars & Scorers
  'Erling Haaland': '哈兰德',
  'Kylian Mbappé': '姆巴佩',
  'Kylian Mbappe': '姆巴佩',
  'Vinícius Júnior': '维尼修斯',
  'Vinicius Junior': '维尼修斯',
  'Jude Bellingham': '贝林厄姆',
  'Lamine Yamal': '亚马尔',
  'Robert Lewandowski': '莱万多夫斯基',
  Raphinha: '拉菲尼亚',
  Pedri: '佩德里',
  Gavi: '加维',
  'Dani Olmo': '奥尔莫',
  'Frenkie de Jong': '德容',
  'Alejandro Balde': '巴尔德',
  'Pau Cubarsí': '库巴西',
  'Jules Koundé': '孔德',
  'Jules Kounde': '孔德',
  'Mohamed Salah': '萨拉赫',
  'Virgil van Dijk': '范戴克',
  'Trent Alexander-Arnold': '阿诺德',
  'Alisson Becker': '阿利松',
  Alisson: '阿利松',
  'Luis Díaz': '路易斯·迪亚斯',
  'Luis Diaz': '路易斯·迪亚斯',
  'Cody Gakpo': '加克波',
  'Dominik Szoboszlai': '索博斯洛伊',
  'Alexis Mac Allister': '麦卡利斯特',
  'Ryan Gravenberch': '赫拉芬贝赫',
  'Darwin Núñez': '努涅斯',
  'Bukayo Saka': '萨卡',
  'Martin Ødegaard': '厄德高',
  'Martin Odegaard': '厄德高',
  'Declan Rice': '赖斯',
  'Kai Havertz': '哈弗茨',
  'William Saliba': '萨利巴',
  'Gabriel Magalhães': '加布里埃尔',
  'Gabriel Jesus': '热苏斯',
  'Gabriel Martinelli': '马丁内利',
  'Leandro Trossard': '特罗萨德',
  'David Raya': '拉亚',
  'Kevin De Bruyne': '德布劳内',
  'Phil Foden': '福登',
  Rodri: '罗德里',
  'Bernardo Silva': 'B席',
  'Rúben Dias': '鲁本·迪亚斯',
  'Josko Gvardiol': '格瓦迪奥尔',
  'Joško Gvardiol': '格瓦迪奥尔',
  'Jeremy Doku': '多库',
  'Jérémy Doku': '多库',
  Savinho: '萨维尼奥',
  'Omar Marmoush': '马尔穆什',
  'Cole Palmer': '帕尔默',
  'Nicolas Jackson': '杰克逊',
  'Enzo Fernández': '恩佐',
  'Moisés Caicedo': '凯塞多',
  'Pedro Neto': '内托',
  'Noni Madueke': '马杜埃凯',
  'Bruno Fernandes': 'B费',
  'Marcus Rashford': '拉什福德',
  'Alejandro Garnacho': '加纳乔',
  'Amad Diallo': '阿马德',
  'Rasmus Højlund': '霍伊伦',
  'Kobbie Mainoo': '梅努',
  'Matthijs de Ligt': '德里赫特',
  'Lisandro Martínez': '利桑德罗',
  'André Onana': '奥纳纳',
  'Son Heung-Min': '孙兴慜',
  'Heung-Min Son': '孙兴慜',
  'James Maddison': '麦迪逊',
  'Dominic Solanke': '索兰克',
  'Dejan Kulusevski': '库卢塞夫斯基',
  'Alexander Isak': '伊萨克',
  'Anthony Gordon': '安东尼·戈登',
  'Bruno Guimarães': '吉马良斯',
  'Sandro Tonali': '托纳利',
  'Ollie Watkins': '沃特金斯',
  'Morgan Rogers': '摩根·罗杰斯',
  'Emiliano Martínez': '大马丁',
  'Bryan Mbeumo': '姆贝莫',
  'Yoane Wissa': '维萨',
  'Kaoru Mitoma': '三笘薰',
  'João Pedro': '若昂·佩德罗',
  'Matheus Cunha': '库尼亚',
  'Jarrod Bowen': '鲍文',
  'Jean-Philippe Mateta': '马特塔',
  'Eberechi Eze': '埃泽',
  'Antoine Semenyo': '塞梅尼奥',
  'Chris Wood': '克里斯·伍德',

  // Real Madrid / Atlético / LaLiga
  Rodrygo: '罗德里戈',
  'Federico Valverde': '巴尔韦德',
  'Eduardo Camavinga': '卡马文加',
  'Aurélien Tchouaméni': '楚阿梅尼',
  'Luka Modric': '莫德里奇',
  'Thibaut Courtois': '库尔图瓦',
  'Antonio Rüdiger': '吕迪格',
  'Éder Militão': '米利唐',
  'Arda Güler': '居莱尔',
  'Brahim Díaz': '迪亚斯',
  Endrick: '恩德里克',
  'Antoine Griezmann': '格列兹曼',
  'Julián Álvarez': '阿尔瓦雷斯',
  'Julian Alvarez': '阿尔瓦雷斯',
  'Alexander Sørloth': '瑟洛特',
  'Jan Oblak': '奥布拉克',
  'Rodrigo De Paul': '德保罗',
  Koke: '科克',
  'Nico Williams': '尼科·威廉姆斯',
  'Iñaki Williams': '伊尼亚基',
  'Takefusa Kubo': '久保建英',
  'Mikel Oyarzabal': '奥亚萨瓦尔',
  ' Martín Zubimendi': '苏维门迪',
  'Álex Baena': '巴埃纳',
  'Ayoze Pérez': '阿约塞·佩雷斯',
  Isco: '伊斯科',
  'Iago Aspas': '阿斯帕斯',
  'Ante Budimir': '布迪米尔',

  // Bundesliga
  'Harry Kane': '凯恩',
  'Jamal Musiala': '穆西亚拉',
  'Michael Olise': '奥利塞',
  'Joshua Kimmich': '基米希',
  'Leroy Sané': '萨内',
  'Serge Gnabry': '格纳布里',
  'Kingsley Coman': '科曼',
  'Alphonso Davies': '阿方索·戴维斯',
  'Dayot Upamecano': '于帕梅卡诺',
  'Kim Min-Jae': '金玟哉',
  'Manuel Neuer': '诺伊尔',
  'Florian Wirtz': '维尔茨',
  'Victor Boniface': '博尼费斯',
  'Patrik Schick': '希克',
  'Granit Xhaka': '扎卡',
  'Alejandro Grimaldo': '格里马尔多',
  'Jeremie Frimpong': '弗林蓬',
  'Serhou Guirassy': '吉拉西',
  'Karim Adeyemi': '阿德耶米',
  'Julian Brandt': '布兰特',
  'Jamie Gittens': '吉滕斯',
  'Nico Schlotterbeck': '施洛特贝克',
  'Gregor Kobel': '科贝尔',
  'Benjamin Sesko': '谢什科',
  'Loïs Openda': '奥蓬达',
  'Xavi Simons': '哈维·西蒙斯',
  'Hugo Ekitiké': '埃基蒂克',
  'Deniz Undav': '翁达夫',

  // Serie A
  'Lautaro Martínez': '劳塔罗',
  'Marcus Thuram': '小图拉姆',
  'Nicolò Barella': '巴雷拉',
  'Hakan Çalhanoglu': '恰尔汗奥卢',
  'Federico Dimarco': '迪马尔科',
  'Alessandro Bastoni': '巴斯托尼',
  'Denzel Dumfries': '邓弗里斯',
  'Yann Sommer': '索默',
  'Rafael Leão': '莱奥',
  'Christian Pulisic': '普利希奇',
  'Tijjani Reijnders': '赖因德斯',
  'Theo Hernández': '特奥',
  'Mike Maignan': '迈尼昂',
  'Álvaro Morata': '莫拉塔',
  'Dusan Vlahovic': '弗拉霍维奇',
  'Kenan Yildiz': '伊尔迪兹',
  'Teun Koopmeiners': '库普梅纳斯',
  'Francisco Conceição': '小孔塞桑',
  'Romelu Lukaku': '卢卡库',
  'Khvicha Kvaratskhelia': '克瓦拉茨赫利亚',
  'Scott McTominay': '麦克托米奈',
  'Ademola Lookman': '卢克曼',
  'Mateo Retegui': '雷特吉',
  'Charles De Ketelaere': '德凯特拉雷',
  'Paulo Dybala': '迪巴拉',
  'Artem Dovbyk': '多夫比克',
  'Moise Kean': '莫伊塞·基恩',
  'Nico Paz': '尼科·帕斯',

  // Ligue 1 & UCL Stars
  'Ousmane Dembélé': '登贝莱',
  'Bradley Barcola': '巴尔科拉',
  'Désiré Doué': '杜埃',
  'Achraf Hakimi': '阿什拉夫',
  Vitinha: '维蒂尼亚',
  'João Neves': '若昂·内维斯',
  'Warren Zaïre-Emery': '扎伊尔-埃梅里',
  'Marquinhos': '马尔基尼奥斯',
  'Gianluigi Donnarumma': '多纳鲁马',
  'Mason Greenwood': '格林伍德',
  'Jonathan David': '乔纳森·戴维',
  'Alexandre Lacazette': '拉卡泽特',
  'Rayan Cherki': '谢尔基',
  'Viktor Gyökeres': '哲凯赖什',
  'Vangelis Pavlidis': '帕夫利季斯',
};

const normalizedPlayerCnMap = new Map<string, string>();
for (const [k, v] of Object.entries(SOCCER_PLAYER_CN_MAP)) {
  normalizedPlayerCnMap.set(k.toLowerCase().trim(), v);
}

export function resolveSoccerPlayerCn(displayName?: string, shortName?: string): string {
  const full = (displayName || '').trim();
  const short = (shortName || '').trim();
  if (full) {
    const exact = SOCCER_PLAYER_CN_MAP[full] || normalizedPlayerCnMap.get(full.toLowerCase());
    if (exact) return exact;
  }
  if (short) {
    const exactShort =
      SOCCER_PLAYER_CN_MAP[short] || normalizedPlayerCnMap.get(short.toLowerCase());
    if (exactShort) return exactShort;
  }
  return short || full || '球员';
}

const COUNTRY_CN: Record<string, string> = {
  England: '英格兰',
  Spain: '西班牙',
  France: '法国',
  Germany: '德国',
  Italy: '意大利',
  Portugal: '葡萄牙',
  Brazil: '巴西',
  Argentina: '阿根廷',
  Netherlands: '荷兰',
  Belgium: '比利时',
  Croatia: '克罗地亚',
  Norway: '挪威',
  Sweden: '瑞典',
  Denmark: '丹麦',
  Switzerland: '瑞士',
  Austria: '奥地利',
  Poland: '波兰',
  Uruguay: '乌拉圭',
  Colombia: '哥伦比亚',
  Morocco: '摩洛哥',
  Egypt: '埃及',
  Senegal: '塞内加尔',
  Nigeria: '尼日利亚',
  Ghana: '加纳',
  'Ivory Coast': '科特迪瓦',
  Cameroon: '喀麦隆',
  Japan: '日本',
  'South Korea': '韩国',
  'Korea Republic': '韩国',
  USA: '美国',
  'United States': '美国',
  Canada: '加拿大',
  Mexico: '墨西哥',
  Scotland: '苏格兰',
  Wales: '威尔士',
  Ireland: '爱尔兰',
  'Republic of Ireland': '爱尔兰',
  Serbia: '塞尔维亚',
  Turkey: '土耳其',
  Türkiye: '土耳其',
  Ukraine: '乌克兰',
  Georgia: '格鲁吉亚',
  Slovakia: '斯洛伐克',
  Slovenia: '斯洛文尼亚',
  Czechia: '捷克',
  'Czech Republic': '捷克',
  Hungary: '匈牙利',
  Greece: '希腊',
  Algeria: '阿尔及利亚',
  Ecuador: '厄瓜多尔',
  Chile: '智利',
  Australia: '澳大利亚',
};

export function resolveCountryCn(raw?: string): string | undefined {
  const clean = (raw || '').trim();
  if (!clean) return undefined;
  return COUNTRY_CN[clean] || clean;
}

export function resolvePositionInfo(rawAbbr?: string, rawName?: string): {
  code: string;
  group: 'GK' | 'DEF' | 'MID' | 'FWD';
  labelCn: string;
} {
  const abbr = (rawAbbr || '').toUpperCase().trim();
  const name = (rawName || '').toLowerCase();

  if (abbr === 'G' || abbr === 'GK' || name.includes('goalkeeper')) {
    return { code: 'GK', group: 'GK', labelCn: '门将' };
  }
  if (
    ['D', 'CD', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'SW', 'CD-L', 'CD-R'].includes(abbr) ||
    name.includes('defender') ||
    name.includes('back')
  ) {
    const labelCn =
      abbr === 'LB' || abbr === 'LWB'
        ? '左后卫'
        : abbr === 'RB' || abbr === 'RWB'
        ? '右后卫'
        : abbr === 'CB' || abbr.startsWith('CD')
        ? '中卫'
        : '后卫';
    return { code: abbr || 'DEF', group: 'DEF', labelCn };
  }
  if (
    ['F', 'CF', 'ST', 'LW', 'RW', 'LF', 'RF', 'SS'].includes(abbr) ||
    name.includes('forward') ||
    name.includes('striker') ||
    name.includes('winger')
  ) {
    const labelCn =
      abbr === 'LW' || abbr === 'LF'
        ? '左边锋'
        : abbr === 'RW' || abbr === 'RF'
        ? '右边锋'
        : abbr === 'CF' || abbr === 'ST'
        ? '中锋'
        : '前锋';
    return { code: abbr || 'FWD', group: 'FWD', labelCn };
  }
  const labelCn =
    abbr === 'CDM' || abbr === 'DM'
      ? '后腰'
      : abbr === 'CAM' || abbr === 'AM'
      ? '前腰'
      : abbr === 'LM'
      ? '左中场'
      : abbr === 'RM'
      ? '右中场'
      : '中场';
  return { code: abbr || 'MID', group: 'MID', labelCn };
}

export function resolveStandingZone(
  leagueKey: SoccerLeagueKey,
  rank: number,
  rawNoteDesc?: string
): SoccerStandingZone {
  const d = (rawNoteDesc || '').toLowerCase();

  if (leagueKey === 'ucl') {
    if (d.includes('round of 16') || rank <= 8) {
      return { type: 'ucl', labelCn: '直通16强淘汰赛 · TOP 1–8' };
    }
    if (d.includes('seeded') && !d.includes('unseeded')) {
      return { type: 'playoff_seeded', labelCn: '淘汰赛附加赛（种子区） · 9–16' };
    }
    if (d.includes('unseeded') || (rank >= 17 && rank <= 24)) {
      return { type: 'playoff_unseeded', labelCn: '淘汰赛附加赛（非种子区） · 17–24' };
    }
    if (rank >= 9 && rank <= 16) {
      return { type: 'playoff_seeded', labelCn: '淘汰赛附加赛（种子区） · 9–16' };
    }
    return { type: 'eliminated', labelCn: '联赛阶段出局区 · 25–36' };
  }

  if (d.includes('champions league qualifying')) {
    return { type: 'ucl_qual', labelCn: '欧冠资格附加赛区' };
  }
  if (d.includes('champions league')) {
    return { type: 'ucl', labelCn: '欧冠正赛席位区' };
  }
  if (d.includes('europa league')) {
    return { type: 'uel', labelCn: '欧联杯资格区' };
  }
  if (d.includes('conference league')) {
    return { type: 'uecl', labelCn: '欧协联资格区' };
  }
  if (d.includes('relegation playoff')) {
    return { type: 'relegation_playoff', labelCn: '保级升降级附加赛' };
  }
  if (d.includes('relegat')) {
    return { type: 'relegation', labelCn: '降级区' };
  }
  return { type: 'none', labelCn: '联赛中游区' };
}
