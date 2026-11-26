export interface NbaTeamMeta {
  abbr: string;
  cityCn: string;
  nameCn: string;
  fullNameCn: string;
  color: string;
}

const RAW_TEAMS: Record<string, NbaTeamMeta> = {
  ATL: { abbr: 'ATL', cityCn: '亚特兰大', nameCn: '老鹰', fullNameCn: '亚特兰大老鹰', color: '#E03A3E' },
  BOS: { abbr: 'BOS', cityCn: '波士顿', nameCn: '凯尔特人', fullNameCn: '波士顿凯尔特人', color: '#007A33' },
  BKN: { abbr: 'BKN', cityCn: '布鲁克林', nameCn: '篮网', fullNameCn: '布鲁克林篮网', color: '#27272A' },
  CHA: { abbr: 'CHA', cityCn: '夏洛特', nameCn: '黄蜂', fullNameCn: '夏洛特黄蜂', color: '#00788C' },
  CHI: { abbr: 'CHI', cityCn: '芝加哥', nameCn: '公牛', fullNameCn: '芝加哥公牛', color: '#CE1141' },
  CLE: { abbr: 'CLE', cityCn: '克利夫兰', nameCn: '骑士', fullNameCn: '克利夫兰骑士', color: '#860038' },
  DAL: { abbr: 'DAL', cityCn: '达拉斯', nameCn: '独行侠', fullNameCn: '达拉斯独行侠', color: '#00538C' },
  DEN: { abbr: 'DEN', cityCn: '丹佛', nameCn: '掘金', fullNameCn: '丹佛掘金', color: '#0E2240' },
  DET: { abbr: 'DET', cityCn: '底特律', nameCn: '活塞', fullNameCn: '底特律活塞', color: '#C8102E' },
  GSW: { abbr: 'GSW', cityCn: '金州', nameCn: '勇士', fullNameCn: '金州勇士', color: '#1D428A' },
  HOU: { abbr: 'HOU', cityCn: '休斯顿', nameCn: '火箭', fullNameCn: '休斯顿火箭', color: '#CE1141' },
  IND: { abbr: 'IND', cityCn: '印第安纳', nameCn: '步行者', fullNameCn: '印第安纳步行者', color: '#002D62' },
  LAC: { abbr: 'LAC', cityCn: '洛杉矶', nameCn: '快船', fullNameCn: '洛杉矶快船', color: '#C8102E' },
  LAL: { abbr: 'LAL', cityCn: '洛杉矶', nameCn: '湖人', fullNameCn: '洛杉矶湖人', color: '#552583' },
  MEM: { abbr: 'MEM', cityCn: '孟菲斯', nameCn: '灰熊', fullNameCn: '孟菲斯灰熊', color: '#5D76A9' },
  MIA: { abbr: 'MIA', cityCn: '迈阿密', nameCn: '热火', fullNameCn: '迈阿密热火', color: '#98002E' },
  MIL: { abbr: 'MIL', cityCn: '密尔沃基', nameCn: '雄鹿', fullNameCn: '密尔沃基雄鹿', color: '#00471B' },
  MIN: { abbr: 'MIN', cityCn: '明尼苏达', nameCn: '森林狼', fullNameCn: '明尼苏达森林狼', color: '#0C2340' },
  NOP: { abbr: 'NOP', cityCn: '新奥尔良', nameCn: '鹈鹕', fullNameCn: '新奥尔良鹈鹕', color: '#0C2340' },
  NYK: { abbr: 'NYK', cityCn: '纽约', nameCn: '尼克斯', fullNameCn: '纽约尼克斯', color: '#F58426' },
  OKC: { abbr: 'OKC', cityCn: '俄克拉荷马', nameCn: '雷霆', fullNameCn: '俄克拉荷马雷霆', color: '#007AC1' },
  ORL: { abbr: 'ORL', cityCn: '奥兰多', nameCn: '魔术', fullNameCn: '奥兰多魔术', color: '#0077C0' },
  PHI: { abbr: 'PHI', cityCn: '费城', nameCn: '76人', fullNameCn: '费城76人', color: '#006BB6' },
  PHX: { abbr: 'PHX', cityCn: '菲尼克斯', nameCn: '太阳', fullNameCn: '菲尼克斯太阳', color: '#E56020' },
  POR: { abbr: 'POR', cityCn: '波特兰', nameCn: '开拓者', fullNameCn: '波特兰开拓者', color: '#E03A3E' },
  SAC: { abbr: 'SAC', cityCn: '萨克拉门托', nameCn: '国王', fullNameCn: '萨克拉门托国王', color: '#5A2D81' },
  SAS: { abbr: 'SAS', cityCn: '圣安东尼奥', nameCn: '马刺', fullNameCn: '圣安东尼奥马刺', color: '#3F3F46' },
  TOR: { abbr: 'TOR', cityCn: '多伦多', nameCn: '猛龙', fullNameCn: '多伦多猛龙', color: '#CE1141' },
  UTA: { abbr: 'UTA', cityCn: '犹他', nameCn: '爵士', fullNameCn: '犹他爵士', color: '#002B5C' },
  WAS: { abbr: 'WAS', cityCn: '华盛顿', nameCn: '奇才', fullNameCn: '华盛顿奇才', color: '#002B5C' },
};

const ESPN_ABBR_ALIAS: Record<string, string> = {
  GS: 'GSW',
  NY: 'NYK',
  SA: 'SAS',
  NO: 'NOP',
  UTAH: 'UTA',
  WSH: 'WAS',
  PHILA: 'PHI',
};

export function resolveTeamMeta(espnAbbr: string, fallbackEn = '', fallbackColor = ''): NbaTeamMeta {
  const upper = (espnAbbr || '').toUpperCase();
  const canonical = ESPN_ABBR_ALIAS[upper] || upper;
  if (RAW_TEAMS[canonical]) {
    return RAW_TEAMS[canonical];
  }
  return {
    abbr: canonical || 'NBA',
    cityCn: '',
    nameCn: fallbackEn || canonical,
    fullNameCn: fallbackEn || canonical,
    color: fallbackColor ? `#${fallbackColor.replace('#', '')}` : '#52525B',
  };
}

const PLAYER_CN_MAP: Record<string, string> = {
  'LeBron James': '詹姆斯',
  'Stephen Curry': '库里',
  'Nikola Jokic': '约基奇',
  'Luka Doncic': '东契奇',
  'Shai Gilgeous-Alexander': '亚历山大',
  'Anthony Edwards': '爱德华兹',
  'Victor Wembanyama': '文班亚马',
  'Kevin Durant': '杜兰特',
  'Jayson Tatum': '塔图姆',
  'Jaylen Brown': '杰伦·布朗',
  'Giannis Antetokounmpo': '字母哥',
  'Tyrese Maxey': '马克西',
  'Joel Embiid': '恩比德',
  'Paul George': '保罗·乔治',
  'James Harden': '哈登',
  'Kawhi Leonard': '伦纳德',
  'Jalen Brunson': '布伦森',
  'Karl-Anthony Towns': '唐斯',
  'Mikal Bridges': '布里奇斯',
  'OG Anunoby': '阿努诺比',
  'Ja Morant': '莫兰特',
  'Jaren Jackson Jr.': '小贾伦',
  'Desmond Bane': '贝恩',
  'Alperen Sengun': '申京',
  'Jalen Green': '杰伦·格林',
  'Amen Thompson': '阿门·汤普森',
  'Fred VanVleet': '范弗里特',
  'Dillon Brooks': '狄龙',
  'Donovan Mitchell': '米切尔',
  'Darius Garland': '加兰',
  'Evan Mobley': '莫布利',
  'Jimmy Butler': '巴特勒',
  'Bam Adebayo': '阿德巴约',
  'Tyler Herro': '希罗',
  'Kyrie Irving': '欧文',
  'Anthony Davis': '安东尼·戴维斯',
  'Austin Reaves': '里夫斯',
  'Devin Booker': '布克',
  'Bradley Beal': '比尔',
  'Damian Lillard': '利拉德',
  'Trae Young': '特雷·杨',
  'LaMelo Ball': '三球',
  'Brandon Miller': '布兰登·米勒',
  'Cade Cunningham': '坎宁安',
  'Paolo Banchero': '班凯罗',
  'Franz Wagner': '小瓦格纳',
  'Tyrese Haliburton': '哈利伯顿',
  'Pascal Siakam': '西亚卡姆',
  'Domantas Sabonis': '小萨博尼斯',
  "De'Aaron Fox": '福克斯',
  'DeMar DeRozan': '德罗赞',
  'Zach LaVine': '拉文',
  'Coby White': '科比·怀特',
  'Josh Giddey': '吉迪',
  'Chet Holmgren': '霍姆格伦',
  'Jalen Williams': '杰伦·威廉姆斯',
  'Jaden McDaniels': '麦克丹尼尔斯',
  'Julius Randle': '兰德尔',
  'Rudy Gobert': '戈贝尔',
  'Draymond Green': '追梦格林',
  'Andrew Wiggins': '维金斯',
  'Jonathan Kuminga': '库明加',
  'Buddy Hield': '希尔德',
  'Anfernee Simons': '西蒙斯',
  'Scoot Henderson': '亨德森',
  'Deni Avdija': '阿夫迪亚',
  'Shaedon Sharpe': '夏普',
  'Deandre Ayton': '艾顿',
  'Cam Thomas': '卡姆·托马斯',
  'Dennis Schroder': '施罗德',
  'Zion Williamson': '锡安',
  'Brandon Ingram': '英格拉姆',
  'Lauri Markkanen': '马尔卡宁',
  'Scottie Barnes': '巴恩斯',
  'RJ Barrett': '巴雷特',
  'Jordan Poole': '普尔',
  'Kristaps Porzingis': '波尔津吉斯',
  'Jrue Holiday': '霍勒迪',
  'Derrick White': '德里克·怀特',
  'Chris Paul': '保罗',
  'Stephon Castle': '卡斯尔',
  'Devin Vassell': '瓦塞尔',
  'Cooper Flagg': '弗拉格',
  'Yang Hansen': '杨瀚森',
};

export function resolvePlayerCn(displayName = '', shortName = ''): string {
  if (PLAYER_CN_MAP[displayName]) {
    return PLAYER_CN_MAP[displayName];
  }
  return shortName || displayName;
}
