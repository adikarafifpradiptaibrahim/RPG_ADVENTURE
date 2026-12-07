import React, { useState } from 'react';
import { Award, CheckCircle2, Coins, Gift, RefreshCw, ScrollText, Shield, Sparkles, X } from 'lucide-react';
import { ActiveGuildContract, GuildContractDef, GuildRank } from '../types/game';
import {
  GUILD_RANKS,
  GUILD_RANK_ORDER,
  getNextGuildRankDef,
} from '../game/guildSystem';
import { soundManager } from '../game/audio';

interface GuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName?: string;
  guildRank: GuildRank;
  guildPoints: number;
  boardContracts: GuildContractDef[];
  activeContracts: ActiveGuildContract[];
  onAcceptContract: (def: GuildContractDef) => { ok: boolean; message: string };
  onRefreshBoard: () => { ok: boolean; message: string };
  onClaimContract: (contractId: string) => { ok: boolean; message: string };
}

export const GuildModal: React.FC<GuildModalProps> = ({
  isOpen,
  onClose,
  guildRank,
  guildPoints,
  boardContracts,
  activeContracts,
  onAcceptContract,
  onRefreshBoard,
  onClaimContract,
}) => {
  const [tab, setTab] = useState<'board' | 'active' | 'ranks'>('board');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const rankDef = GUILD_RANKS[guildRank];
  const nextRank = getNextGuildRankDef(guildRank);
  const progressPct = nextRank
    ? Math.min(
        100,
        Math.max(0, Math.round(((guildPoints - rankDef.minPoints) / (nextRank.minPoints - rankDef.minPoints)) * 100))
      )
    : 100;

  const unclaimedActive = activeContracts.filter((c) => !c.claimed);
  const readyToClaimCount = unclaimedActive.filter((c) => c.completed).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in font-sans">
      <div className="game-modal-card relative w-full max-w-3xl max-h-[86vh] bg-stone-950/95 border-2 border-amber-500/45 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 border-b border-stone-800 bg-gradient-to-r from-amber-950/55 via-stone-950 to-stone-950 px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center font-black text-2xl shadow-lg shrink-0"
              style={{
                borderColor: rankDef.badgeColor,
                backgroundColor: 'rgba(24, 24, 27, 0.9)',
                color: rankDef.badgeColor,
              }}
            >
              {rankDef.rank}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black text-amber-200 tracking-wide truncate">
                Adventurer&apos;s Guild Eldoria
              </h2>
              <p className="text-xs text-stone-300 truncate">
                Resepsionis Elena • Gelar:{' '}
                <span className="font-bold" style={{ color: rankDef.badgeColor }}>
                  {rankDef.titleId}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.playMenuClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-stone-900 hover:bg-red-950/80 text-stone-300 hover:text-red-300 border border-stone-700 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guild Rank Progress Strip */}
        <div className="shrink-0 bg-stone-900/80 border-b border-stone-800 px-5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-300 font-semibold flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              Poin Guild: <span className="font-mono font-bold text-amber-300">{guildPoints} GP</span>
              {nextRank ? (
                <span className="text-stone-400">
                  (Menuju Rank {nextRank.rank}: {nextRank.minPoints} GP)
                </span>
              ) : (
                <span className="text-yellow-300 font-bold">(RANK MAKSIMAL)</span>
              )}
            </span>
            <span className="text-[11px] font-bold text-emerald-300 hidden sm:inline">{rankDef.bonusSummaryId}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-stone-950 border border-stone-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="shrink-0 px-5 pt-2.5 pb-2 border-b border-stone-800/80 flex items-center justify-between gap-2 flex-wrap bg-stone-950">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('board')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'board'
                  ? 'bg-amber-500 text-stone-950 border-amber-300 shadow'
                  : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>Papan Kontrak</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('active')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'active'
                  ? 'bg-cyan-600 text-white border-cyan-400 shadow'
                  : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Kontrak Aktif ({unclaimedActive.length}/3)</span>
              {readyToClaimCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-stone-950 text-[9px] font-black leading-none animate-pulse">
                  {readyToClaimCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('ranks')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                tab === 'ranks'
                  ? 'bg-purple-600 text-white border-purple-400 shadow'
                  : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Hadiah Rank F→S</span>
            </button>
          </div>

          {tab === 'board' && (
            <button
              type="button"
              onClick={() => {
                soundManager.playMenuClick();
                const res = onRefreshBoard();
                setBanner({ ok: res.ok, text: res.message });
              }}
              className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Perbarui Papan Misi</span>
            </button>
          )}
        </div>

        {banner && (
          <div
            className={`mx-5 mt-3 px-4 py-2 rounded-xl border text-xs font-bold ${
              banner.ok
                ? 'bg-emerald-950/65 border-emerald-500/50 text-emerald-200'
                : 'bg-amber-950/65 border-amber-500/50 text-amber-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto modal-scroll-area p-5 space-y-3">
          {tab === 'board' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {boardContracts.map((def) => {
                const isAlreadyActive = unclaimedActive.some((c) => c.id === def.id);
                const fullActive = unclaimedActive.length >= 3;
                const catColor =
                  def.category === 'boss_expedition'
                    ? 'text-red-300 bg-red-950/50 border-red-500/40'
                    : def.category === 'hunt_animal'
                      ? 'text-emerald-300 bg-emerald-950/50 border-emerald-500/40'
                      : def.category === 'collect_material'
                        ? 'text-cyan-300 bg-cyan-950/50 border-cyan-500/40'
                        : 'text-amber-300 bg-amber-950/50 border-amber-500/40';
                const catLabel =
                  def.category === 'boss_expedition'
                    ? 'Ekspedisi Boss'
                    : def.category === 'hunt_animal'
                      ? 'Buruan Liar'
                      : def.category === 'collect_material'
                        ? 'Pengumpulan'
                        : 'Pembasmian';

                return (
                  <div
                    key={def.id}
                    className="p-4 rounded-2xl bg-stone-900/90 border border-stone-700/80 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${catColor}`}>
                          {catLabel} • Rank {def.minRank}+
                        </span>
                        <span className="text-[11px] font-mono font-bold text-amber-300">
                          Target: {def.targetCount}x {def.targetLabelId}
                        </span>
                      </div>
                      <h4 className="font-extrabold text-sm text-stone-100">{def.titleId}</h4>
                      <p className="text-xs text-stone-400 leading-relaxed">{def.descriptionId}</p>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-stone-800">
                      <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                        <span className="text-amber-300 flex items-center gap-1">
                          <Coins className="w-3 h-3" /> {def.rewardGold} Gold
                        </span>
                        <span className="text-emerald-300">+{def.rewardGuildPoints} GP</span>
                        <span className="text-sky-300">+{def.rewardExp} EXP</span>
                        {def.rewardEnhanceStones > 0 && (
                          <span className="text-cyan-300">+{def.rewardEnhanceStones}💎 Batu Tempa</span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isAlreadyActive || fullActive}
                        onClick={() => {
                          soundManager.playMenuClick();
                          const res = onAcceptContract(def);
                          setBanner({ ok: res.ok, text: res.message });
                        }}
                        className={`w-full py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                          isAlreadyActive
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                            : fullActive
                              ? 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              : 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-stone-950 active:scale-98'
                        }`}
                      >
                        {isAlreadyActive ? '✓ Sedang Diambil' : fullActive ? 'Slot Kontrak Penuh (3/3)' : 'Ambil Kontrak'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'active' && (
            <div className="space-y-3">
              {unclaimedActive.length === 0 ? (
                <div className="py-10 text-center text-stone-400 text-sm">
                  Belum ada kontrak aktif. Buka tab <span className="text-amber-300 font-bold">Papan Kontrak</span> untuk mengambil tugas berburu!
                </div>
              ) : (
                unclaimedActive.map((c) => {
                  const pct = Math.min(100, Math.round((c.currentCount / c.targetCount) * 100));
                  return (
                    <div
                      key={c.id}
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        c.completed
                          ? 'bg-emerald-950/35 border-emerald-400/60'
                          : 'bg-stone-900/85 border-stone-700/80'
                      }`}
                    >
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-stone-100">{c.titleId}</h4>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-800 text-amber-300">
                            {c.currentCount}/{c.targetCount}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400">{c.descriptionId}</p>
                        <div className="w-full h-2 rounded-full bg-stone-950 border border-stone-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              c.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2.5 text-[11px] font-bold pt-0.5">
                          <span className="text-amber-300">+{c.rewardGold} Gold</span>
                          <span className="text-emerald-300">+{c.rewardGuildPoints} GP</span>
                          <span className="text-sky-300">+{c.rewardExp} EXP</span>
                          {c.rewardEnhanceStones > 0 && (
                            <span className="text-cyan-300">+{c.rewardEnhanceStones} Batu Tempa</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!c.completed}
                        onClick={() => {
                          const res = onClaimContract(c.id);
                          setBanner({ ok: res.ok, text: res.message });
                        }}
                        className={`shrink-0 px-4 py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          c.completed
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-stone-950 shadow-lg'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <Gift className="w-4 h-4" />
                        <span>{c.completed ? 'Klaim Hadiah' : 'Belum Selesai'}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'ranks' && (
            <div className="space-y-2.5">
              {GUILD_RANK_ORDER.map((rKey) => {
                const def = GUILD_RANKS[rKey];
                const reached = guildPoints >= def.minPoints;
                const isCurrent = guildRank === rKey;
                return (
                  <div
                    key={rKey}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-amber-950/35 border-amber-400/75'
                        : reached
                          ? 'bg-stone-900/85 border-emerald-500/35'
                          : 'bg-stone-950/75 border-stone-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl border flex items-center justify-center font-black text-lg shrink-0"
                        style={{ borderColor: def.badgeColor, color: def.badgeColor }}
                      >
                        {def.rank}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-stone-100 flex items-center gap-1.5">
                          <span>{def.titleId}</span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black border border-amber-400/40">
                              Rank Saat Ini
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-emerald-300 font-medium mt-0.5 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>{def.bonusSummaryId}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-mono font-bold text-amber-300">{def.minPoints} GP</span>
                      <div className="text-[10px] text-stone-400">{reached ? '✓ Terbuka' : 'Terkunci'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
