export interface NbaTeamMeta {
  abbr: string;
  cityCn: string;
  nameCn: string;
  fullNameCn: string;
  color: string;
}

export const RAW_NBA_TEAMS: Record<string, NbaTeamMeta> = {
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
  if (RAW_NBA_TEAMS[canonical]) {
    return RAW_NBA_TEAMS[canonical];
  }
  return {
    abbr: canonical || 'NBA',
    cityCn: '',
    nameCn: fallbackEn || canonical,
    fullNameCn: fallbackEn || canonical,
    color: fallbackColor ? `#${fallbackColor.replace('#', '')}` : '#52525B',
  };
}

const CANONICAL_TO_ESPN_SLUG: Record<string, string> = {
  GSW: 'gs',
  NYK: 'ny',
  SAS: 'sa',
  NOP: 'no',
  UTA: 'utah',
  WAS: 'wsh',
};

export function toEspnTeamSlug(idOrAbbr: string): string {
  const clean = String(idOrAbbr || '').trim();
  if (/^\d+$/.test(clean)) return clean;
  const upper = clean.toUpperCase();
  const canonical = ESPN_ABBR_ALIAS[upper] || upper;
  return CANONICAL_TO_ESPN_SLUG[canonical] || canonical.toLowerCase();
}

export function translateTournamentHeadlineCn(rawHeadline?: string): string | undefined {
  const h = String(rawHeadline || '').trim();
  if (!h) return undefined;
  if (/nba cup/i.test(h)) {
    if (/championship|final/i.test(h) && !/semi|quarter/i.test(h)) return 'NBA杯 · 冠军决赛';
    if (/semifinal/i.test(h)) return 'NBA杯 · 半决赛';
    if (/quarterfinal/i.test(h)) return 'NBA杯 · 八强淘汰赛';
    if (/group/i.test(h)) return 'NBA杯 · 小组赛';
    return 'NBA杯';
  }
  if (/play-in/i.test(h)) return '季后赛附加赛';
  if (/nba finals/i.test(h)) return 'NBA 总决赛';
  if (/conf.*finals|conference finals/i.test(h)) return '分区决赛';
  if (/semifinals/i.test(h)) return '分区半决赛';
  if (/first round/i.test(h)) return '季后赛首轮';
  return undefined;
}

export const NBA_PLAYER_CN_MAP: Record<string, string> = {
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
  'Jamal Murray': '贾马尔·穆雷',
  'Aaron Gordon': '阿隆·戈登',
  'Michael Porter Jr.': '小波特',
  'Russell Westbrook': '威少',
  'Christian Braun': '布劳恩',
  'Payton Pritchard': '普理查德',
  'Al Horford': '霍福德',
  'Jarrett Allen': '贾勒特·阿伦',
  'Max Strus': '斯特鲁斯',
  'Caris LeVert': '勒韦尔',
  'Ty Jerome': '泰·杰罗姆',
  'Josh Hart': '约什·哈特',
  'Miles McBride': '麦克布莱德',
  'Mitchell Robinson': '米切尔·罗宾逊',
  'Brook Lopez': '大洛佩斯',
  'Bobby Portis': '波蒂斯',
  'Khris Middleton': '米德尔顿',
  'Myles Turner': '特纳',
  'Andrew Nembhard': '内姆哈德',
  'Bennedict Mathurin': '马瑟林',
  'Jalen Suggs': '萨格斯',
  'Moritz Wagner': '大瓦格纳',
  'Jalen Johnson': '杰伦·约翰逊',
  'Dyson Daniels': '戴森·丹尼尔斯',
  'Zaccharie Risacher': '里萨谢',
  'Clint Capela': '卡佩拉',
  'De\'Andre Hunter': '亨特',
  'Jalen Duren': '杜伦',
  'Jaden Ivey': '艾维',
  'Tobias Harris': '托拜厄斯·哈里斯',
  'Malik Beasley': '比斯利',
  'Ausar Thompson': '奥萨尔·汤普森',
  'Immanuel Quickley': '奎克利',
  'Gradey Dick': '迪克',
  'Jakob Poeltl': '珀尔特尔',
  'Nikola Vucevic': '武切维奇',
  'Ayo Dosunmu': '道苏姆',
  'Terry Rozier': '罗齐尔',
  'Jaime Jaquez Jr.': '哈克斯',
  'Nikola Jovic': '约维奇',
  'Kel\'el Ware': '韦尔',
  'Luguentz Dort': '多尔特',
  'Isaiah Hartenstein': '哈尔滕施泰因',
  'Alex Caruso': '卡鲁索',
  'Cason Wallace': '华莱士',
  'Aaron Wiggins': '阿隆·维金斯',
  'Klay Thompson': '克莱·汤普森',
  'P.J. Washington': 'PJ·华盛顿',
  'Daniel Gafford': '加福德',
  'Dereck Lively II': '莱夫利',
  'Naji Marshall': '马绍尔',
  'Quentin Grimes': '格莱姆斯',
  'Rui Hachimura': '八村垒',
  'D\'Angelo Russell': '拉塞尔',
  'Dalton Knecht': '克内克特',
  'Max Christie': '克里斯蒂',
  'Norman Powell': '鲍威尔',
  'Ivica Zubac': '祖巴茨',
  'Derrick Jones Jr.': '小德里克·琼斯',
  'Nicolas Batum': '巴图姆',
  'Naz Reid': '纳兹·里德',
  'Mike Conley': '康利',
  'Donte DiVincenzo': '迪温琴佐',
  'Brandin Podziemski': '波杰姆斯基',
  'Moses Moody': '穆迪',
  'Kevon Looney': '卢尼',
  'Gary Payton II': '小佩顿',
  'Jabari Smith Jr.': '小贾巴里',
  'Tari Eason': '伊森',
  'Reed Sheppard': '谢泼德',
  'Steven Adams': '亚当斯',
  'Zach Edey': '扎克·埃迪',
  'Santi Aldama': '阿尔达马',
  'Scotty Pippen Jr.': '小皮蓬',
  'Jaylen Wells': '韦尔斯',
  'Jusuf Nurkic': '努尔基奇',
  'Tyus Jones': '泰厄斯·琼斯',
  'Grayson Allen': '格雷森·阿伦',
  'Royce O\'Neale': '奥尼尔',
  'Ryan Dunn': '瑞安·邓恩',
  'Keegan Murray': '基根·穆雷',
  'Malik Monk': '蒙克',
  'Kevin Huerter': '许尔特',
  'Dejounte Murray': '德章泰·穆雷',
  'CJ McCollum': '麦科勒姆',
  'Trey Murphy III': '墨菲三世',
  'Herbert Jones': '赫伯特·琼斯',
  'Jeremy Sochan': '索汉',
  'Harrison Barnes': '哈里森·巴恩斯',
  'Keldon Johnson': '凯尔登·约翰逊',
  'Keyonte George': '基昂特·乔治',
  'Walker Kessler': '凯斯勒',
  'Collin Sexton': '塞克斯顿',
  'John Collins': '约翰·科林斯',
  'Jerami Grant': '格兰特',
  'Toumani Camara': '卡马拉',
  'Donovan Clingan': '克林根',
  'Alexandre Sarr': '萨尔',
  'Bilal Coulibaly': '库利巴利',
  'Kyle Kuzma': '库兹马',
  'Jonas Valanciunas': '瓦兰丘纳斯',
  'Jordan Clarkson': '克拉克森',
  'Andre Drummond': '德拉蒙德',
  'Davion Mitchell': '戴维恩·米切尔',
  'Duncan Robinson': '邓肯·罗宾逊',
  'Jared McCain': '麦凯恩',
  'Kelly Oubre Jr.': '乌布雷',
  'Caleb Martin': '凯莱布·马丁',
  'Guerschon Yabusele': '亚布塞莱',
  'Kyle Lowry': '洛瑞',
  'Eric Gordon': '埃里克·戈登',
  'Precious Achiuwa': '阿丘瓦',
  'Cameron Payne': '佩恩',
  'Sam Hauser': '豪泽',
  'Luke Kornet': '科内特',
  'Dean Wade': '迪恩·韦德',
  'Isaac Okoro': '奥科罗',
  'Obi Toppin': '托平',
  'T.J. McConnell': '麦康奈尔',
  'Aaron Nesmith': '内史密斯',
  'Cole Anthony': '科尔·安东尼',
  'Jonathan Isaac': '艾萨克',
  'Wendell Carter Jr.': '小温德尔·卡特',
  'Kentavious Caldwell-Pope': '波普',
  'Goga Bitadze': '比塔泽',
  'Bogdan Bogdanovic': '博格丹',
  'Onyeka Okongwu': '奥孔古',
  'Gary Trent Jr.': '特伦特',
  'Taurean Prince': '普林斯',
  'Kris Dunn': '克里斯·邓恩',
  'Amir Coffey': '科菲',
  'Terance Mann': '曼恩',
  'Kevin Porter Jr.': '小凯文·波特',
  'Gabe Vincent': '文森特',
  'Jarred Vanderbilt': '范德比尔特',
  'Jaxson Hayes': '海斯',
  'Christian Wood': '伍德',
  'Bronny James': '布朗尼',
  'Dorian Finney-Smith': '芬尼-史密斯',
  'Cameron Johnson': '卡梅隆·约翰逊',
  'Ben Simmons': '本·西蒙斯',
  'Nic Claxton': '克拉克斯顿',
  'Bojan Bogdanovic': '博扬',
  'Mark Williams': '马克·威廉姆斯',
  'Miles Bridges': '迈尔斯·布里奇斯',
  'Grant Williams': '格兰特·威廉姆斯',
  'Tre Mann': '特雷·曼恩',
  'Isaiah Stewart': '斯图尔特',
  'Tim Hardaway Jr.': '小哈达威',
  'Ron Holland II': '霍兰德',
  'Lonzo Ball': '朗佐·鲍尔',
  'Patrick Williams': '帕威',
  'Matisse Thybulle': '塞布尔',
  'Robert Williams III': '罗威',
  'Cam Whitmore': '惠特摩尔',
  'Bruce Brown': '布鲁斯·布朗',
  'Kelly Olynyk': '奥利尼克',
  'Zach Collins': '扎克·科林斯',
  'Tre Jones': '特雷·琼斯',
  'Julian Champagnie': '尚帕尼',
  'Taylor Hendricks': '亨德里克斯',
  'Nikola Topic': '托皮奇',
};

export function resolvePlayerCn(displayName = '', shortName = ''): string {
  if (NBA_PLAYER_CN_MAP[displayName]) {
    return NBA_PLAYER_CN_MAP[displayName];
  }
  return shortName || displayName;
}

export type NbaInjurySeverityKey = 'out' | 'doubtful' | 'questionable' | 'probable';

export function translateInjuryStatusCn(
  rawStatus = '',
  rawAbbr = ''
): { severity: NbaInjurySeverityKey; statusCn: string } {
  const s = rawStatus.trim().toLowerCase();
  const a = rawAbbr.trim().toUpperCase();

  if (s.includes('suspension') || s.includes('suspended') || a === 'SUSP') {
    return { severity: 'out', statusCn: '禁赛缺阵' };
  }
  if (
    s === 'out' ||
    s.includes('out for') ||
    s.includes('injured reserve') ||
    a === 'O' ||
    a === 'IR'
  ) {
    return { severity: 'out', statusCn: '缺阵' };
  }
  if (s.includes('doubtful') || a === 'D') {
    return { severity: 'doubtful', statusCn: '大概率缺阵' };
  }
  if (s.includes('questionable') || a === 'Q') {
    return { severity: 'questionable', statusCn: '出战成疑' };
  }
  if (s.includes('day-to-day') || s.includes('day to day') || s.includes('gtd') || a === 'DD') {
    return { severity: 'questionable', statusCn: '每日观察' };
  }
  if (s.includes('probable') || a === 'P') {
    return { severity: 'probable', statusCn: '大概率出战' };
  }
  return { severity: 'questionable', statusCn: '出战成疑' };
}

const INJURY_SIDE_MAP: Record<string, string> = {
  left: '左',
  right: '右',
  both: '双侧',
  bilateral: '双侧',
};

const INJURY_PART_MAP: Record<string, string> = {
  ankle: '脚踝',
  knee: '膝盖',
  hamstring: '腿筋',
  calf: '小腿',
  foot: '足部',
  toe: '脚趾',
  groin: '腹股沟',
  hip: '髋部',
  quad: '股四头肌',
  quadriceps: '股四头肌',
  achilles: '跟腱',
  shin: '胫骨',
  thigh: '大腿',
  leg: '腿部',
  'lower leg': '小腿',
  back: '腰背部',
  'lower back': '下背部',
  'upper back': '上背部',
  shoulder: '肩部',
  wrist: '手腕',
  hand: '手部',
  thumb: '拇指',
  finger: '手指',
  elbow: '手肘',
  arm: '手臂',
  forearm: '前臂',
  neck: '颈部',
  rib: '肋骨',
  ribs: '肋骨',
  chest: '胸部',
  pectoral: '胸肌',
  abdomen: '腹部',
  abdominal: '腹部',
  core: '核心肌群',
  pelvis: '骨盆',
  head: '头部',
  face: '面部',
  eye: '眼部',
  nose: '鼻部',
  jaw: '下颌',
  tooth: '牙齿',
  concussion: '脑震荡',
  illness: '生病不适',
  rest: '轮休',
  personal: '个人事务',
  'not injury related': '非伤病原因',
  "coach's decision": '教练安排',
  suspension: '联盟禁赛',
  'g league': '发展联盟征召',
};

const INJURY_DETAIL_SUFFIX_SET = new Set([
  '酸痛',
  '扭伤',
  '拉伤',
  '挫伤',
  '骨挫伤',
  '骨折',
  '撕裂',
  '炎症',
  '肿胀',
  '痉挛',
  '紧绷',
  '脱臼',
  '裂伤',
  '术后恢复',
  '肌腱炎',
  '滑囊炎',
]);

const INJURY_DETAIL_MAP: Record<string, string> = {
  soreness: '酸痛',
  sprain: '扭伤',
  strain: '拉伤',
  contusion: '挫伤',
  bruise: '挫伤',
  'bone bruise': '骨挫伤',
  fracture: '骨折',
  'stress fracture': '应力性骨折',
  'stress reaction': '应力性反应',
  surgery: '术后恢复',
  'post-op': '术后恢复',
  tear: '撕裂',
  torn: '撕裂',
  acl: '前交叉韧带伤病',
  mcl: '内侧副韧带伤病',
  meniscus: '半月板伤病',
  inflammation: '炎症',
  swelling: '肿胀',
  tendinitis: '肌腱炎',
  tendinopathy: '肌腱炎',
  bursitis: '滑囊炎',
  'plantar fasciitis': '足底筋膜炎',
  impingement: '撞击综合征',
  spasms: '痉挛',
  tightness: '紧绷',
  dislocation: '脱臼',
  subluxation: '半脱位',
  laceration: '裂伤',
  hyperextension: '过度伸展',
  avulsion: '撕脱伤',
  concussion: '脑震荡保护协议',
  'concussion protocol': '脑震荡保护协议',
  illness: '身体不适',
  flu: '流感不适',
  respiratory: '呼吸道不适',
  stomach: '肠胃不适',
  migraine: '偏头痛',
  rest: '轮休',
  'load management': '负荷管理',
  'injury management': '伤病负荷管理',
  'injury recovery': '伤愈恢复',
  recovery: '伤病恢复',
  conditioning: '体能恢复',
  'return to competition reconditioning': '比赛体能恢复',
  personal: '个人原因',
  'personal reasons': '个人原因',
  suspension: '禁赛',
  'league suspension': '联盟禁赛',
  'team suspension': '队内禁赛',
};

const NON_ANATOMICAL_PARTS = new Set([
  '脑震荡',
  '生病不适',
  '轮休',
  '个人事务',
  '非伤病原因',
  '教练安排',
  '联盟禁赛',
  '发展联盟征召',
]);

export function translateInjuryReasonCn(details: any): string {
  if (!details || typeof details !== 'object') {
    return '伤病观察';
  }
  const rawSide = String(details.side || '').trim().toLowerCase();
  const rawType = String(details.type || details.location || '').trim();
  const rawDetail = String(details.detail || '').trim();

  const sideCn = INJURY_SIDE_MAP[rawSide] || '';
  const typeLower = rawType.toLowerCase();
  const detailLower = rawDetail.toLowerCase();

  const partCn = INJURY_PART_MAP[typeLower] || '';
  const isUnspecifiedDetail =
    !detailLower ||
    detailLower === 'not specified' ||
    detailLower === 'unspecified' ||
    detailLower === 'none' ||
    detailLower === 'other';

  const condCn = isUnspecifiedDetail ? '' : INJURY_DETAIL_MAP[detailLower] || '';

  if (partCn && condCn) {
    if (partCn === condCn || (partCn === '生病不适' && condCn.includes('不适'))) {
      return condCn;
    }
    if (INJURY_DETAIL_SUFFIX_SET.has(condCn)) {
      return `${sideCn}${partCn}${condCn}`;
    }
    return `${sideCn}${partCn} · ${condCn}`;
  }

  if (partCn) {
    if (NON_ANATOMICAL_PARTS.has(partCn)) {
      return partCn;
    }
    return `${sideCn}${partCn}伤势`;
  }

  if (condCn) {
    return `${sideCn}${condCn}`;
  }

  if (rawType && !/not specified/i.test(rawType)) {
    return `${sideCn}${rawType}`;
  }

  return '伤病观察';
}
