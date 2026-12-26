import {useState} from 'react';
import {
  Check,
  Copy,
  Lock,
  Share2,
  Swords,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  isValidOperatorCode,
  normalizeCodeInput,
  sanitizeNickname,
} from '../lib/battle/socialStorage';
import type {FriendEntry, SocialState} from '../lib/battle/socialStorage';

interface FriendsTabProps {
  social: SocialState;
  isOnline: boolean;
  codeRegeneratedNotice: string | null;
  onUpdateNickname: (nickname: string) => void;
  onAddFriend: (code: string, name: string) => void;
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

export function FriendsTab({
  social,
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
  const [friendAddedOk, setFriendAddedOk] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);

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

  const handleAddSubmit = () => {
    setFriendError(null);
    setFriendAddedOk(false);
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
    const cleanName = friendName.trim().slice(0, 24) || normalized;
    onAddFriend(normalized, cleanName);
    setFriendCode('');
    setFriendName('');
    setFriendAddedOk(true);
    window.setTimeout(() => setFriendAddedOk(false), 2500);
  };

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      {/* Privacy Banner */}
      <div className="text-[11px] leading-snug text-[#B8D4C2] border border-[#38BDF8]/25 bg-[#0C141C]/80 rounded-lg px-3 py-2 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Privacidade: nenhum dado pessoal além do apelido digitado é usado. A conexão
          é direta entre os aparelhos (WebRTC/PeerJS) e tudo é fictício/simulado.
        </span>
      </div>

      {!isOnline && (
        <div className="text-xs text-[#FBBF24] border border-[#FBBF24]/35 bg-[#FBBF24]/10 rounded-lg px-3 py-2 flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Você está offline. Você ainda pode editar apelido e gerenciar sua lista;
            desafios online exigem internet.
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
              Envie este código fixo para amigos adicionarem você e desafiarem direto.
            </p>

            <div className="mt-3 rounded-xl border border-[#00FF88]/35 bg-[#09120B] p-4 text-center">
              <div className="text-[10.5px] text-[#8BA393] mb-1">
                Salvo localmente neste aparelho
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

        {/* Add Friend Form & Saved Friends List */}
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
                  Nome / apelido
                </label>
                <input
                  id="friend-name-input"
                  type="text"
                  maxLength={24}
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddSubmit();
                  }}
                  placeholder="ex.: Ana"
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#00FF88]/25 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none focus:ring-2 focus:ring-[#00FF88]/60"
                />
              </div>
            </div>
            {friendError && (
              <p className="mt-2 text-xs text-[#FF3B5C]">{friendError}</p>
            )}
            {friendAddedOk && (
              <p className="mt-2 text-xs text-[#00FF88]">
                Amigo salvo localmente com sucesso!
              </p>
            )}
            <button
              type="button"
              onClick={handleAddSubmit}
              className="mt-3 w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#33FFA0] transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salvar amigo</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#00FF88]/12">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-bold text-[#E6F4EA] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span>Amigos salvos ({social.friends.length})</span>
              </span>
            </div>

            {social.friends.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#00FF88]/20 bg-[#0A0F0A] p-4 text-center text-xs text-[#8BA393]">
                Nenhum amigo salvo ainda. Peça o código{' '}
                <span className="text-[#E6F4EA]">CW-XXXXXX</span> de um amigo e
                adicione acima.
              </div>
            ) : (
              <ul className="space-y-2">
                {social.friends.map((friend) => (
                  <li
                    key={friend.id}
                    className="rounded-xl border border-[#00FF88]/18 bg-[#0A100B] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#E6F4EA] truncate">
                        {friend.name}
                      </div>
                      <div className="text-[11px] text-[#8BA393] tabular-nums">
                        {friend.code}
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
                        aria-label={`Remover ${friend.name}`}
                        className="min-w-[38px] min-h-[38px] rounded-lg border border-[#8BA393]/25 text-[#8BA393] hover:text-[#FF3B5C] hover:border-[#FF3B5C]/40 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
