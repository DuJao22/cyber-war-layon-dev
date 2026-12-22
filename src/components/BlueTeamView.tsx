import {AlertTriangle, CheckCircle2, Circle, Shield, ShieldCheck} from 'lucide-react';
import {
  BLUE_TEAM_BLOCK_XP,
  BLUE_TEAM_CHECKLIST_BONUS_XP,
  BLUE_TEAM_FIXES,
} from '../data/gameData';
import type {GameProgress, LogEntry} from '../types/game';

interface BlueTeamViewProps {
  progress: GameProgress;
  onBlockAnomalyIp: () => void;
  onToggleFix: (fixId: string) => void;
}

export function BlueTeamView({
  progress,
  onBlockAnomalyIp,
  onToggleFix,
}: BlueTeamViewProps) {
  const anomalyIp = '192.168.1.66';
  const isAnomalyBlocked = progress.blockedIps.includes(anomalyIp);
  const allFixesDone = BLUE_TEAM_FIXES.every((f) =>
    progress.blueTeamFixes.includes(f.id)
  );

  const logs: LogEntry[] = [
    {
      id: 'log-1',
      timestamp: '21:10:02',
      source: 'auth-sim',
      level: 'INFO',
      message: 'Sessão local iniciada por operator (10.0.0.10)',
    },
    {
      id: 'log-2',
      timestamp: '21:11:19',
      source: 'web-sim',
      level: 'INFO',
      message: 'Requisição GET /status concluída (200 OK)',
    },
    {
      id: 'log-3',
      timestamp: '21:12:44',
      source: 'web-sim',
      level: 'WARN',
      message: 'Entrada não validada detectada no formulário /contato',
    },
    {
      id: 'log-4',
      timestamp: '21:13:08',
      source: 'auth-sim',
      level: 'ALERT',
      message: 'Login anômalo detectado — origem fictícia 192.168.1.66 (5 falhas)',
      isAnomaly: true,
    },
    {
      id: 'log-5',
      timestamp: '21:13:55',
      source: 'fw-sim',
      level: isAnomalyBlocked ? 'DEFENSE' : 'WARN',
      message: isAnomalyBlocked
        ? 'Origem 192.168.1.66 bloqueada no firewall simulado (DENY)'
        : 'Origem 192.168.1.66 ainda aguarda regra de bloqueio',
    },
  ];

  if (progress.blockedIps.includes('10.0.0.99')) {
    logs.push({
      id: 'log-6',
      timestamp: '21:15:01',
      source: 'fw-sim',
      level: 'DEFENSE',
      message: 'Origem da IA simulada (10.0.0.99) bloqueada no firewall',
    });
  }

  const getLevelColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'ALERT':
        return 'text-[#FF3B5C]';
      case 'WARN':
        return 'text-[#FBBF24]';
      case 'DEFENSE':
        return 'text-[#00FF88]';
      default:
        return 'text-[#38BDF8]';
    }
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#38BDF8] font-semibold">
            <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Monitoramento e defesa simulados</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#E6F4EA]">Blue Team</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            Acompanhe logs do laboratório, bloqueie origens suspeitas no firewall e
            aplique correções de segurança.
          </p>
        </div>
        <div className="text-xs text-[#8BA393] tabular-nums">
          Bloqueios ativos:{' '}
          <span className="text-[#38BDF8] font-semibold">
            {progress.blockedIps.length}
          </span>
        </div>
      </div>

      {/* Highlighted Anomaly Alert Card */}
      <section
        className={`p-5 rounded-xl border transition-colors ${
          isAnomalyBlocked
            ? 'cyber-card border-[#00FF88]/35'
            : 'cyber-card-blue border-[#38BDF8]/45 cyber-glow-blue'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {isAnomalyBlocked ? (
                <>
                  <ShieldCheck
                    className="w-4 h-4 text-[#00FF88] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[#00FF88]">Ameaça simulada contida</span>
                </>
              ) : (
                <>
                  <AlertTriangle
                    className="w-4 h-4 text-[#FF3B5C] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[#FF3B5C]">
                    Alerta destacado · Login anômalo
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-[#8BA393]">
                ·
              </span>
              <span className="text-[#38BDF8] tabular-nums">
                +{BLUE_TEAM_BLOCK_XP} XP
              </span>
            </div>
            <h2 className="mt-2 text-base sm:text-lg font-bold text-[#E6F4EA]">
              Origem fictícia: {anomalyIp}
            </h2>
            <p className="mt-1 text-xs text-[#8BA393] leading-relaxed">
              {isAnomalyBlocked
                ? 'Esta origem já foi bloqueada no estado global do laboratório e aparece como DENY no comando "firewall status" do Terminal.'
                : 'Foram detectadas 5 tentativas seguidas de login em conta administrativa. Bloquear aqui reflete imediatamente no Terminal.'}
            </p>
          </div>

          <div className="shrink-0">
            {isAnomalyBlocked ? (
              <div className="min-h-[44px] px-4 py-2 rounded-lg border border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88] text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Origem bloqueada</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onBlockAnomalyIp}
                className="w-full md:w-auto min-h-[46px] px-5 py-2.5 rounded-lg bg-[#38BDF8] text-[#051018] text-sm font-semibold hover:bg-[#62CEFA] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                Bloquear origem no firewall
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Log Feed */}
        <section className="lg:col-span-7 cyber-card-blue p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#38BDF8]/15">
            <h2 className="text-sm font-bold text-[#E6F4EA]">Feed de logs simulados</h2>
            <span className="text-[11px] text-[#8BA393] tabular-nums">
              {logs.length} eventos
            </span>
          </div>

          <div className="mt-3 space-y-2.5 text-xs">
            {logs.map((log) => (
              <div
                key={log.id}
                className={`p-3 rounded-lg border ${
                  log.isAnomaly && !isAnomalyBlocked
                    ? 'border-[#FF3B5C]/40 bg-[#FF3B5C]/10'
                    : 'border-[#38BDF8]/12 bg-[#080E14]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[#8BA393] tabular-nums">{log.timestamp}</span>
                  <span aria-hidden="true" className="text-[#8BA393]">
                    ·
                  </span>
                  <span className={`font-semibold ${getLevelColor(log.level)}`}>
                    {log.level}
                  </span>
                  <span aria-hidden="true" className="text-[#8BA393]">
                    ·
                  </span>
                  <span className="text-[#B8D4C2]">{log.source}</span>
                </div>
                <p className="mt-1 text-[#E6F4EA] leading-relaxed">{log.message}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Remediation Checklist */}
        <section className="lg:col-span-5 cyber-card-blue p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#38BDF8]/15">
            <h2 className="text-sm font-bold text-[#E6F4EA]">Checklist de correções</h2>
            <span className="text-[11px] text-[#38BDF8] tabular-nums font-semibold">
              {progress.blueTeamFixes.length}/{BLUE_TEAM_FIXES.length}
            </span>
          </div>

          <div className="mt-3 space-y-3 flex-1">
            {BLUE_TEAM_FIXES.map((fix) => {
              const done = progress.blueTeamFixes.includes(fix.id);
              return (
                <button
                  key={fix.id}
                  type="button"
                  onClick={() => onToggleFix(fix.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors min-h-[56px] flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    done
                      ? 'border-[#00FF88]/35 bg-[#0F1711]/90'
                      : 'border-[#38BDF8]/20 bg-[#080E14] hover:border-[#38BDF8]/45'
                  }`}
                >
                  {done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#00FF88] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          done ? 'text-[#00FF88]' : 'text-[#E6F4EA]'
                        }`}
                      >
                        {fix.title}
                      </span>
                      <span className="text-[11px] text-[#38BDF8] tabular-nums shrink-0">
                        {done ? 'Feito' : `+${fix.xpReward} XP`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#8BA393] leading-relaxed">
                      {fix.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[#38BDF8]/15 text-[11px] text-[#8BA393]">
            {allFixesDone ? (
              <span className="text-[#00FF88] font-semibold">
                Checklist completo! Bônus de +{BLUE_TEAM_CHECKLIST_BONUS_XP} XP concedido
                e refletido no comando security audit.
              </span>
            ) : (
              <span>
                Conclua os 3 itens para ganhar um bônus extra de +
                {BLUE_TEAM_CHECKLIST_BONUS_XP} XP.
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
