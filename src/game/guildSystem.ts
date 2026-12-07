import {
  ActiveGuildContract,
  GuildContractDef,
  GuildRank,
} from '../types/game';

export interface GuildRankDef {
  rank: GuildRank;
  minPoints: number;
  titleId: string;
  badgeColor: string;
  expBonus: number;
  goldBonus: number;
  atkBonus: number;
  defBonus: number;
  maxHpBonus: number;
  maxMpBonus: number;
  bonusSummaryId: string;
}

export const GUILD_RANK_ORDER: GuildRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];

export const GUILD_RANKS: Record<GuildRank, GuildRankDef> = {
  F: {
    rank: 'F',
    minPoints: 0,
    titleId: 'Petualang Pemula',
    badgeColor: '#94a3b8',
    expBonus: 0,
    goldBonus: 0,
    atkBonus: 0,
    defBonus: 0,
    maxHpBonus: 0,
    maxMpBonus: 0,
    bonusSummaryId: 'Peringkat Awal Guild (Selesaikan kontrak untuk naik peringkat)',
  },
  E: {
    rank: 'E',
    minPoints: 60,
    titleId: 'Pemburu Terdaftar',
    badgeColor: '#34d399',
    expBonus: 0.05,
    goldBonus: 0.03,
    atkBonus: 0,
    defBonus: 0,
    maxHpBonus: 0.03,
    maxMpBonus: 0,
    bonusSummaryId: '+5% EXP • +3% Gold • +3% Max HP',
  },
  D: {
    rank: 'D',
    minPoints: 160,
    titleId: 'Penjaga Pesisir Eldoria',
    badgeColor: '#38bdf8',
    expBonus: 0.06,
    goldBonus: 0.05,
    atkBonus: 0.03,
    defBonus: 0,
    maxHpBonus: 0.05,
    maxMpBonus: 0.03,
    bonusSummaryId: '+5% Gold Drop • +6% EXP • +3% ATK • +5% Max HP',
  },
  C: {
    rank: 'C',
    minPoints: 320,
    titleId: 'Ksatria Pengembara',
    badgeColor: '#60a5fa',
    expBonus: 0.08,
    goldBonus: 0.08,
    atkBonus: 0.05,
    defBonus: 0.04,
    maxHpBonus: 0.07,
    maxMpBonus: 0.05,
    bonusSummaryId: '+8% Gold & EXP • +5% ATK • +4% DEF • +7% HP',
  },
  B: {
    rank: 'B',
    minPoints: 550,
    titleId: 'Penjelajah Elit Kerajaan',
    badgeColor: '#c084fc',
    expBonus: 0.10,
    goldBonus: 0.12,
    atkBonus: 0.06,
    defBonus: 0.05,
    maxHpBonus: 0.10,
    maxMpBonus: 0.06,
    bonusSummaryId: '+10% Max HP • +12% Gold • +10% EXP • +6% ATK',
  },
  A: {
    rank: 'A',
    minPoints: 900,
    titleId: 'Juara Agung Eldoria',
    badgeColor: '#f59e0b',
    expBonus: 0.12,
    goldBonus: 0.16,
    atkBonus: 0.08,
    defBonus: 0.07,
    maxHpBonus: 0.14,
    maxMpBonus: 0.08,
    bonusSummaryId: '+14% Max HP • +16% Gold • +12% EXP • +8% ATK & +7% DEF',
  },
  S: {
    rank: 'S',
    minPoints: 1400,
    titleId: 'Legenda Eldoria',
    badgeColor: '#facc15',
    expBonus: 0.15,
    goldBonus: 0.20,
    atkBonus: 0.10,
    defBonus: 0.10,
    maxHpBonus: 0.10,
    maxMpBonus: 0.10,
    bonusSummaryId: 'Gelar Legenda Eldoria: +10% Semua Stat & +20% Gold • +15% EXP',
  },
};

export interface GuildRankPassives {
  rank: GuildRank;
  titleId: string;
  badgeColor: string;
  expMult: number;
  goldMult: number;
  atkMult: number;
  defMult: number;
  maxHpMult: number;
  maxMpMult: number;
}

export function computeGuildRankBonuses(rank?: GuildRank | null): GuildRankPassives {
  const def = GUILD_RANKS[rank && GUILD_RANKS[rank] ? rank : 'F'];
  return {
    rank: def.rank,
    titleId: def.titleId,
    badgeColor: def.badgeColor,
    expMult: 1 + def.expBonus,
    goldMult: 1 + def.goldBonus,
    atkMult: 1 + def.atkBonus,
    defMult: 1 + def.defBonus,
    maxHpMult: 1 + def.maxHpBonus,
    maxMpMult: 1 + def.maxMpBonus,
  };
}

export function rankFromGuildPoints(points: number): GuildRank {
  let result: GuildRank = 'F';
  for (let i = 0; i < GUILD_RANK_ORDER.length; i++) {
    const r = GUILD_RANK_ORDER[i];
    if (points >= GUILD_RANKS[r].minPoints) {
      result = r;
    }
  }
  return result;
}

export function getNextGuildRankDef(currentRank: GuildRank): GuildRankDef | null {
  const idx = GUILD_RANK_ORDER.indexOf(currentRank);
  if (idx < 0 || idx >= GUILD_RANK_ORDER.length - 1) return null;
  return GUILD_RANKS[GUILD_RANK_ORDER[idx + 1]];
}

export const GUILD_CONTRACT_POOL: GuildContractDef[] = [
  {
    id: 'bounty_slime_cleanup',
    minRank: 'F',
    category: 'slay_monster',
    titleId: 'Pembersihan Slime Lembah',
    descriptionId: 'Kalahkan 5 Slime hijau yang berkeliaran di padang rumput sekitar Desa Utama.',
    targetType: 'slime',
    targetLabelId: 'Slime',
    targetCount: 5,
    rewardGuildPoints: 25,
    rewardGold: 110,
    rewardExp: 90,
    rewardEnhanceStones: 1,
  },
  {
    id: 'bounty_deer_pelt',
    minRank: 'F',
    category: 'hunt_animal',
    titleId: 'Perburuan Rusa Padang',
    descriptionId: 'Buru 3 Rusa Liar di padang rumput Eldoria untuk pasokan daging dapur & kulit.',
    targetType: 'animal:deer',
    targetLabelId: 'Rusa Liar',
    targetCount: 3,
    rewardGuildPoints: 30,
    rewardGold: 135,
    rewardExp: 95,
    rewardEnhanceStones: 1,
  },
  {
    id: 'bounty_rabbit_catch',
    minRank: 'F',
    category: 'hunt_animal',
    titleId: 'Ketangkasan Memanah Kelinci',
    descriptionId: 'Tangkap/buru 4 Kelinci Padang yang lincah sebelum mereka kabur.',
    targetType: 'animal:rabbit',
    targetLabelId: 'Kelinci Padang',
    targetCount: 4,
    rewardGuildPoints: 26,
    rewardGold: 120,
    rewardExp: 80,
    rewardEnhanceStones: 1,
  },
  {
    id: 'bounty_goblin_raiders',
    minRank: 'E',
    category: 'slay_monster',
    titleId: 'Usir Penjarah Goblin Pesisir',
    descriptionId: 'Basmi 5 Goblin pengganggu jalur pelabuhan dan pantai selatan Sanctuary.',
    targetType: 'goblin',
    targetLabelId: 'Goblin',
    targetCount: 5,
    rewardGuildPoints: 40,
    rewardGold: 180,
    rewardExp: 140,
    rewardEnhanceStones: 1,
  },
  {
    id: 'bounty_boar_tusk',
    minRank: 'E',
    category: 'hunt_animal',
    titleId: 'Kendalikan Babi Hutan Agresif',
    descriptionId: 'Buru 3 Babi Hutan teritorial di pinggiran hutan dan perbukitan.',
    targetType: 'animal:boar',
    targetLabelId: 'Babi Hutan',
    targetCount: 3,
    rewardGuildPoints: 45,
    rewardGold: 195,
    rewardExp: 150,
    rewardEnhanceStones: 1,
  },
  {
    id: 'bounty_skeleton_patrol',
    minRank: 'D',
    category: 'slay_monster',
    titleId: 'Patroli Makam Tengkorak',
    descriptionId: 'Kalahkan 5 Prajurit Tengkorak atau Penyihir Tengkorak di gurun & reruntuhan.',
    targetType: 'skeleton',
    targetLabelId: 'Tengkorak',
    targetCount: 5,
    rewardGuildPoints: 55,
    rewardGold: 240,
    rewardExp: 210,
    rewardEnhanceStones: 2,
  },
  {
    id: 'bounty_iron_supply',
    minRank: 'D',
    category: 'collect_material',
    titleId: 'Logistik Bijih Besi Guild',
    descriptionId: 'Kumpulkan 4 Bijih Besi Eldoria dari buruan monster untuk persediaan pandai besi.',
    targetType: 'material:mat_iron_ore',
    targetLabelId: 'Bijih Besi',
    targetCount: 4,
    rewardGuildPoints: 50,
    rewardGold: 260,
    rewardExp: 190,
    rewardEnhanceStones: 2,
  },
  {
    id: 'bounty_spider_mist',
    minRank: 'C',
    category: 'slay_monster',
    titleId: 'Eksplorasi Hutan Kabut',
    descriptionId: 'Tumbangkan 5 Laba-Laba Hutan beracun di wilayah Hutan Kabut Timur.',
    targetType: 'spider',
    targetLabelId: 'Laba-Laba Hutan',
    targetCount: 5,
    rewardGuildPoints: 75,
    rewardGold: 330,
    rewardExp: 290,
    rewardEnhanceStones: 2,
  },
  {
    id: 'bounty_snow_fox',
    minRank: 'C',
    category: 'hunt_animal',
    titleId: 'Bulu Hangat Puncak Utara',
    descriptionId: 'Buru 3 Rubah Salju Utara di pegunungan es untuk pasokan mantel hangat.',
    targetType: 'animal:snow_fox',
    targetLabelId: 'Rubah Salju',
    targetCount: 3,
    rewardGuildPoints: 80,
    rewardGold: 360,
    rewardExp: 310,
    rewardEnhanceStones: 2,
  },
  {
    id: 'bounty_swamp_crawler',
    minRank: 'B',
    category: 'slay_monster',
    titleId: 'Penumpasan Monster Rawa',
    descriptionId: 'Kalahkan 4 Monster Lintah Rawa atau Serigala Es di zona tingkat menengah.',
    targetType: 'swamp_crawler',
    targetLabelId: 'Monster Rawa/Es',
    targetCount: 4,
    rewardGuildPoints: 105,
    rewardGold: 460,
    rewardExp: 420,
    rewardEnhanceStones: 3,
  },
  {
    id: 'bounty_golem_quarry',
    minRank: 'B',
    category: 'slay_monster',
    titleId: 'Hancurkan Penjaga Golem Batu',
    descriptionId: 'Tumbangkan 3 Golem Batu berzirah tebal untuk mengamankan tambang utara.',
    targetType: 'golem',
    targetLabelId: 'Golem Batu',
    targetCount: 3,
    rewardGuildPoints: 115,
    rewardGold: 520,
    rewardExp: 470,
    rewardEnhanceStones: 3,
  },
  {
    id: 'bounty_boss_titan',
    minRank: 'A',
    category: 'boss_expedition',
    titleId: 'Ekspedisi Boss: Titan Obsidian',
    descriptionId: 'Tumbangkan World Boss Sang Titan Obsidian di Arena Colosseum Utara.',
    targetType: 'boss:boss_titan',
    targetLabelId: 'Titan Obsidian',
    targetCount: 1,
    rewardGuildPoints: 190,
    rewardGold: 950,
    rewardExp: 900,
    rewardEnhanceStones: 4,
  },
  {
    id: 'bounty_boss_jarrus',
    minRank: 'A',
    category: 'boss_expedition',
    titleId: 'Ekspedisi Boss: Cacing Purba Jarrus',
    descriptionId: 'Kalahkan World Boss Jarrus Sang Penunggu Pasir di Kawah Pusaran Solaria.',
    targetType: 'boss:boss_jarrus',
    targetLabelId: 'Boss Jarrus',
    targetCount: 1,
    rewardGuildPoints: 220,
    rewardGold: 1150,
    rewardExp: 1050,
    rewardEnhanceStones: 5,
  },
  {
    id: 'bounty_boss_ignis',
    minRank: 'S',
    category: 'boss_expedition',
    titleId: 'Ekspedisi Agung: Naga Ignis',
    descriptionId: 'Tumbangkan Raja Naga Api Ignis di Kaldera Vulkanik Selatan untuk kejayaan abadi.',
    targetType: 'boss:boss_dragonfang',
    targetLabelId: 'Naga Ignis',
    targetCount: 1,
    rewardGuildPoints: 300,
    rewardGold: 1650,
    rewardExp: 1500,
    rewardEnhanceStones: 6,
  },
];

export function rollBoardContracts(
  playerRank: GuildRank,
  existingIds: string[] = [],
  count = 3
): GuildContractDef[] {
  const rankIdx = GUILD_RANK_ORDER.indexOf(playerRank);
  // Allow contracts up to 1 rank above current rank so progression stays exciting
  const maxRankIdx = Math.min(GUILD_RANK_ORDER.length - 1, Math.max(1, rankIdx + 1));
  const eligible = GUILD_CONTRACT_POOL.filter(
    (c) => GUILD_RANK_ORDER.indexOf(c.minRank) <= maxRankIdx && !existingIds.includes(c.id)
  );
  const fallbackPool = eligible.length >= count
    ? eligible
    : GUILD_CONTRACT_POOL.filter((c) => GUILD_RANK_ORDER.indexOf(c.minRank) <= maxRankIdx);

  const shuffled = [...fallbackPool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export function createActiveContract(def: GuildContractDef): ActiveGuildContract {
  return {
    ...def,
    currentCount: 0,
    completed: false,
    claimed: false,
  };
}

function matchesTarget(contractTarget: string, eventTag: string): boolean {
  if (contractTarget === eventTag) return true;
  if (contractTarget === 'skeleton' && eventTag === 'skeleton_mage') return true;
  if (contractTarget === 'swamp_crawler' && eventTag === 'frost_wolf') return true;
  if (contractTarget === 'slime' && eventTag === 'magma_slime') return true;
  return false;
}

export function advanceGuildContractProgress(
  contracts: ActiveGuildContract[] | undefined,
  eventTag: string,
  amount = 1
): { nextContracts: ActiveGuildContract[]; changed: boolean; newlyCompleted: ActiveGuildContract[] } {
  if (!contracts || contracts.length === 0 || amount <= 0) {
    return { nextContracts: contracts || [], changed: false, newlyCompleted: [] };
  }

  let changed = false;
  const newlyCompleted: ActiveGuildContract[] = [];

  const nextContracts = contracts.map((c) => {
    if (c.claimed || c.completed) return c;
    if (!matchesTarget(c.targetType, eventTag)) return c;
    changed = true;
    const nextCount = Math.min(c.targetCount, c.currentCount + amount);
    const completed = nextCount >= c.targetCount;
    const updated: ActiveGuildContract = {
      ...c,
      currentCount: nextCount,
      completed,
    };
    if (completed) {
      newlyCompleted.push(updated);
    }
    return updated;
  });

  return { nextContracts, changed, newlyCompleted };
}
