import { type FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, Star, Trash2, UserCheck, X } from 'lucide-react';
import type { AuthUser, FavoriteTeam } from '../types/user';

interface AuthModalProps {
  open: boolean;
  user: AuthUser | null;
  favorites: FavoriteTeam[];
  onClose: () => void;
  onLogin: (
    identifier: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onRegister: (
    username: string,
    email: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onLogout: () => Promise<void>;
  onToggleFavorite: (team: FavoriteTeam) => void;
}

export function AuthModal({
  open,
  user,
  favorites,
  onClose,
  onLogin,
  onRegister,
  onLogout,
  onToggleFavorite,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await onLogin(identifier, password)
          : await onRegister(username, email, password);
      if (!res.ok) {
        setError(res.error);
      } else {
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const nbaFavs = favorites.filter((f) => f.sport === 'nba');
  const soccerFavs = favorites.filter((f) => f.sport === 'soccer');
  const lolFavs = favorites.filter((f) => f.sport === 'lol');

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-2xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-xs font-black text-white dark:bg-white dark:text-zinc-950">
                  {user ? user.username.slice(0, 1).toUpperCase() : 'NF'}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                    {user ? user.username : '账号与主队关注'}
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {user ? user.email : '登录后跨设备持久同步你关注的球队'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="关闭弹窗"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!user ? (
              <div className="mt-5 space-y-4">
                {/* Mode Tabs */}
                <div className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/90">
                  {(
                    [
                      { id: 'login', label: '登录' },
                      { id: 'register', label: '注册新账号' },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setMode(tab.id);
                          setError(null);
                        }}
                        className={`relative rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-700 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {favorites.length > 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-xs text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                    <span>
                      当前浏览器已临时关注 <strong>{favorites.length}</strong> 支队伍，
                      {mode === 'login' ? '登录' : '注册'}后将自动合并保存至账号。
                    </span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3">
                  {mode === 'login' ? (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        用户名或邮箱
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="输入用户名或注册邮箱"
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:border-zinc-300 dark:focus:bg-zinc-800"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          用户名
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="2~24 位中英文、数字或下划线"
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:border-zinc-300 dark:focus:bg-zinc-800"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          邮箱
                        </label>
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:border-zinc-300 dark:focus:bg-zinc-800"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      密码
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'login' ? '输入登录密码' : '至少 6 位密码'}
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-white dark:focus:border-zinc-300 dark:focus:bg-zinc-800"
                    />
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-zinc-900 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {submitting
                      ? '正在提交…'
                      : mode === 'login'
                      ? '登录并同步关注'
                      : '注册并开启同步'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2.5 text-xs dark:border-emerald-400/20 dark:bg-emerald-400/10">
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                    <UserCheck className="h-4 w-4" />
                    已关注 {favorites.length} 支队伍
                  </span>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-black/5 hover:text-rose-600 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    退出
                  </button>
                </div>

                {favorites.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    暂未关注任何球队
                    <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
                      在赛程卡片或排名榜点击队伍旁的 ★ 星标即可添加主队
                    </p>
                  </div>
                ) : (
                  <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                    {nbaFavs.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-zinc-400 uppercase">
                          NBA 主队 ({nbaFavs.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {nbaFavs.map((f) => (
                            <span
                              key={`nba-${f.teamKey}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 py-1 pr-2 pl-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {f.teamLogo && (
                                <img
                                  src={f.teamLogo}
                                  alt={f.teamName}
                                  className="h-4 w-4 object-contain"
                                />
                              )}
                              <span>{f.teamName}</span>
                              <button
                                type="button"
                                onClick={() => onToggleFavorite(f)}
                                title="取消关注"
                                className="ml-0.5 rounded-full p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:hover:bg-zinc-700"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {soccerFavs.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-zinc-400 uppercase">
                          足球俱乐部 ({soccerFavs.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {soccerFavs.map((f) => (
                            <span
                              key={`soccer-${f.teamKey}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 py-1 pr-2 pl-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {f.teamLogo && (
                                <img
                                  src={f.teamLogo}
                                  alt={f.teamName}
                                  className="h-4 w-4 object-contain"
                                />
                              )}
                              <span>{f.teamName}</span>
                              <button
                                type="button"
                                onClick={() => onToggleFavorite(f)}
                                title="取消关注"
                                className="ml-0.5 rounded-full p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:hover:bg-zinc-700"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {lolFavs.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-zinc-400 uppercase">
                          LOL 战队 ({lolFavs.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {lolFavs.map((f) => (
                            <span
                              key={`lol-${f.teamKey}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 py-1 pr-2 pl-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {f.teamLogo && (
                                <img
                                  src={f.teamLogo}
                                  alt={f.teamKey}
                                  className="h-4 w-4 rounded-xs bg-zinc-900 p-0.5 object-contain"
                                />
                              )}
                              <span className="font-bold">{f.teamKey}</span>
                              <button
                                type="button"
                                onClick={() => onToggleFavorite(f)}
                                title="取消关注"
                                className="ml-0.5 rounded-full p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-rose-500 dark:hover:bg-zinc-700"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
