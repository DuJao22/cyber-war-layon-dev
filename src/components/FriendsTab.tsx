import {useState} from 'react';
import {
  Check,
  Copy,
  Loader2,
  Lock,
  Share2,
  Swords,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import type {AuthAccountController} from '../hooks/useAuthAccount';
import type {CloudUserProfile} from '../lib/cloudSync';
import {findUserByOperatorCode} from '../lib/cloudSync';
import {
  isValidOperatorCode,
  normalizeCodeInput,
  sanitizeNickname,
} from '../lib/battle/socialStorage';
import type {FriendEntry, SocialState} from '../lib/battle/socialStorage';
import {GoogleAccountCard} from './GoogleAccountCard';

interface FriendsTabProps {
  account: AuthAccountController;
  social: SocialState;
  friendProfiles: Record<string, CloudUserProfile>;
  isOnline: boolean;
  codeRegeneratedNotice: string | null;
  onUpdateNickname: (nickname: string) => void;
  onAddFriend: (entry: Omit<FriendEntry, 'id' | 'addedAt'>) => void;
  onRemoveFriend: (id: string) => void;
  onChallengeFriend: (friend: FriendEntry) => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function getFriendInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] ?? 'OP').slice(0, 2).toUpperCase();
}

export function FriendsTab({
  account,
  social,
  friendProfiles,
  isOnline,
  codeRegeneratedNotice,
  onUpdateNickname,
  onAddFriend,
  onRemoveFriend,
  onChallengeFriend,
}: FriendsTabProps) {
  const [nicknameDraft, setNicknameDraft] = useState(social.nickname);
  const [nickSaved, setNickSaved] = useState(false);

  const [friendCode, setFriendCode] = useState('');
  const [friendName, setFriendName] = useState('');
  const [friendError, setFriendError] = useState<string | null>(null);
  const [friendNotice, setFriendNotice] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({});

  const handleSaveNickname = () => {
    const cleaned = sanitizeNickname(nicknameDraft);
    setNicknameDraft(cleaned);
    onUpdateNickname(cleaned);
    setNickSaved(true);
    window.setTimeout(() => setNickSaved(false), 2000);
  };

  const handleCopyCode = async () => {
    const ok = await copyTextSafe(social.operatorCode);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    }
  };

  const handleShareCode = async () => {
    const shareText = `Me desafie no CYBER WAR! Meu código de operador: ${social.operatorCode}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'CYBER WAR — Código de Operador',
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share failed — fallback to copy
      }
    }
    await handleCopyCode();
  };

  const handleAddSubmit = async () => {
    setFriendError(null);
    setFriendNotice(null);
    const normalized = normalizeCodeInput(friendCode);
    if (!isValidOperatorCode(normalized)) {
      setFriendError('Formato inválido. Use CW-XXXXXX (ex.: CW-7K4M9P).');
      return;
    }
    if (normalized === social.operatorCode) {
      setFriendError('Você não pode adicionar o seu próprio código.');
      return;
    }
    if (social.friends.some((f) => f.code === normalized)) {
      setFriendError('Este código já está na sua lista de amigos.');
      return;
    }

    let foundProfile: CloudUserProfile | null = null;
    if (account.user && isOnline) {
      setSearching(true);
      try {
        foundProfile = await findUserByOperatorCode(normalized);
      } catch {
        foundProfile = null;
      } finally {
        setSearching(false);
      }
    }

    const displayName =
      friendName.trim().slice(0, 24) ||
      foundProfile?.displayName ||
      normalized;

    onAddFriend({
      code: normalized,
      name: displayName,
      ...(foundProfile
        ? {
            uid: foundProfile.uid,
            photoURL: foundProfile.photoURL,
            rankName: foundProfile.rankName,
            xp: foundProfile.xp,
          }
        : {}),
    });

    setFriendCode('');
    setFriendName('');
    setFriendNotice(
      foundProfile
        ? `Amigo encontrado e sincronizado: ${foundProfile.displayName} (${foundProfile.rankName}).`
        : account.user && isOnline
          ? 'Perfil não encontrado na nuvem ainda — salvo localmente pelo código CW-.'
          : 'Amigo salvo localmente com sucesso!'
    );
    window.setTimeout(() => setFriendNotice(null), 4000);
  };

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      {/* Google Account Card for cloud friends & real presence */}
      <GoogleAccountCard
        account={account}
        variant="compact"
        showGuestButton={false}
        operatorCode={social.operatorCode}
      />

      {/* Privacy Banner */}
      <div className="text-[11px] leading-snug text-[#B8D4C2] border border-[#38BDF8]/25 bg-[#0C141C]/80 rounded-lg px-3 py-2 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Privacidade: sem conta obrigatória. Quando logado com Google, apenas nome
          público, foto, código CW-, patente, XP e status online ficam visíveis para
          amigos.
        </span>
      </div>

      {!isOnline && (
        <div className="text-xs text-[#FBBF24] border border-[#FBBF24]/35 bg-[#FBBF24]/10 rounded-lg px-3 py-2 flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Você está offline. Você ainda pode editar apelido e gerenciar sua lista;
            presença ao vivo e desafios online exigem internet.
          </span>
        </div>
      )}

      {codeRegeneratedNotice && (
        <div className="text-xs text-[#FBBF24] border border-[#FBBF24]/35 bg-[#FBBF24]/10 rounded-lg px-3 py-2">
          {codeRegeneratedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* My Operator Code & Nickname */}
        <section className="lg:col-span-5 bento-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#E6F4EA]">
              Meu código de operador
            </h2>
            <p className="text-xs text-[#8BA393] mt-1">
              Envie este código fixo para amigos adicionarem você e verem seu status.
            </p>

            <div className="mt-3 rounded-xl border border-[#00FF88]/35 bg-[#09120B] p-4 text-center">
              <div className="text-[10.5px] text-[#8BA393] mb-1">
                {account.user ? 'Vinculado à sua conta Google' : 'Salvo localmente'}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-widest text-[#00FF88] select-all">
                {social.operatorCode}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[42px] px-3 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#33FFA0] transition-colors"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleShareCode}
                className="min-h-[42px] px-3 py-2 rounded-lg border border-[#00FF88]/35 text-[#00FF88] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#00FF88]/10 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Compartilhar</span>
              </button>
            </div>
          </div>

          {/* Editable Nickname */}
          <div className="pt-4 border-t border-[#00FF88]/12">
            <label
              htmlFor="operator-nickname-input"
              className="block text-xs font-bold text-[#E6F4EA]"
            >
              Seu apelido nas batalhas
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                id="operator-nickname-input"
                type="text"
                maxLength={20}
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveNickname();
                }}
                placeholder="ex.: GhostBR"
                className="flex-1 min-w-0 min-h-[40px] px-3 rounded-lg border border-[#00FF88]/25 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none focus:ring-2 focus:ring-[#00FF88]/60"
              />
              <button
                type="button"
                onClick={handleSaveNickname}
                className="shrink-0 min-h-[40px] px-3.5 rounded-lg border border-[#00FF88]/35 bg-[#00FF88]/10 text-[#00FF88] text-xs font-semibold hover:bg-[#00FF88]/20 transition-colors"
              >
                {nickSaved ? 'Salvo!' : 'Salvar'}
              </button>
            </div>
          </div>
        </section>

        {/* Add Friend Form & Saved Friends List with Live Presence */}
        <section className="lg:col-span-7 bento-card p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#E6F4EA] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
              <span>Adicionar amigo</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="friend-code-input"
                  className="block text-[11px] text-[#8BA393] mb-1"
                >
                  Código do amigo (CW-XXXXXX)
                </label>
                <input
                  id="friend-code-input"
                  type="text"
                  value={friendCode}
                  onChange={(e) => {
                    setFriendCode(e.target.value);
                    setFriendError(null);
                  }}
                  placeholder="CW-XXXXXX"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#00FF88]/25 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 uppercase focus:outline-none focus:ring-2 focus:ring-[#00FF88]/60"
                />
              </div>
              <div>
                <label
                  htmlFor="friend-name-input"
                  className="block text-[11px] text-[#8BA393] mb-1"
                >
                  Nome / apelido (opcional se logado)
                </label>
                <input
                  id="friend-name-input"
                  type="text"
                  maxLength={24}
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleAddSubmit();
                  }}
                  placeholder="ex.: Ana"
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#00FF88]/25 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none focus:ring-2 focus:ring-[#00FF88]/60"
                />
              </div>
            </div>
            {friendError && (
              <p className="mt-2 text-xs text-[#FF3B5C]">{friendError}</p>
            )}
            {friendNotice && (
              <p className="mt-2 text-xs text-[#00FF88]">{friendNotice}</p>
            )}
            <button
              type="button"
              disabled={searching}
              onClick={() => void handleAddSubmit()}
              className="mt-3 w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#33FFA0] disabled:opacity-60 transition-colors"
            >
              {searching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{searching ? 'Buscando perfil...' : 'Adicionar amigo'}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#00FF88]/12">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-bold text-[#E6F4EA] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span>Amigos salvos ({social.friends.length})</span>
              </span>
              {account.user && (
                <span className="text-[10.5px] text-[#00FF88]">
                  Sincronizados na conta
                </span>
              )}
            </div>

            {social.friends.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#00FF88]/20 bg-[#0A0F0A] p-4 text-center text-xs text-[#8BA393]">
                Nenhum amigo salvo ainda. Peça o código{' '}
                <span className="text-[#E6F4EA]">CW-XXXXXX</span> de um amigo e
                adicione acima.
              </div>
            ) : (
              <ul className="space-y-2">
                {social.friends.map((friend) => {
                  const live = friendProfiles[friend.code];
                  const displayName = friend.name || live?.displayName || friend.code;
                  const photoURL = live?.photoURL ?? friend.photoURL ?? null;
                  const rankName = live?.rankName ?? friend.rankName;
                  const xp = live?.xp ?? friend.xp;
                  const isFriendOnline = live?.presence === 'online';
                  const hasPresence = Boolean(live);

                  return (
                    <li
                      key={friend.id}
                      className="rounded-xl border border-[#00FF88]/18 bg-[#0A100B] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          {photoURL && !brokenPhotos[friend.code] ? (
                            <img
                              src={photoURL}
                              alt={displayName}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenPhotos((prev) => ({
                                  ...prev,
                                  [friend.code]: true,
                                }))
                              }
                              className="w-10 h-10 rounded-full border border-[#00FF88]/30 object-cover"
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              className="w-10 h-10 rounded-full border border-[#00FF88]/30 bg-[#0E1810] text-[#00FF88] text-xs font-bold flex items-center justify-center"
                            >
                              {getFriendInitials(displayName)}
                            </div>
                          )}
                          <span
                            title={
                              hasPresence
                                ? isFriendOnline
                                  ? 'Online'
                                  : 'Offline'
                                : 'Status local'
                            }
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#0A100B] ${
                              isFriendOnline
                                ? 'bg-[#00FF88]'
                                : 'bg-[#64748B]'
                            }`}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-sm font-bold text-[#E6F4EA] truncate">
                              {displayName}
                            </span>
                            {hasPresence && (
                              <span
                                className={`text-[10.5px] font-semibold ${
                                  isFriendOnline ? 'text-[#00FF88]' : 'text-[#8BA393]'
                                }`}
                              >
                                {isFriendOnline ? 'Online' : 'Offline'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#8BA393] tabular-nums truncate">
                            {friend.code}
                            {rankName ? ` · ${rankName}` : ''}
                            {typeof xp === 'number' ? ` · ${xp} XP` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => onChallengeFriend(friend)}
                          className="flex-1 sm:flex-initial min-h-[38px] px-3.5 rounded-lg bg-[#FF3B5C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FF5773] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                        >
                          <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Desafiar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(friend.id)}
                          aria-label={`Remover ${displayName}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg border border-[#8BA393]/25 text-[#8BA393] hover:text-[#FF3B5C] hover:border-[#FF3B5C]/40 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
