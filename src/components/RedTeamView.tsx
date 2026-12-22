import {useState} from 'react';
import {AlertTriangle, CheckCircle2, Crosshair, Search} from 'lucide-react';
import {RED_TEAM_VULNERABILITIES} from '../data/gameData';
import type {GameProgress, SeverityLevel} from '../types/game';

interface RedTeamViewProps {
  progress: GameProgress;
  onCompleteScan: () => void;
  onRegisterFinding: (vulnId: string) => void;
}

export function RedTeamView({
  progress,
  onCompleteScan,
  onRegisterFinding,
}: RedTeamViewProps) {
  const [scanning, setScanning] = useState(false);
  const [scanPercent, setScanPercent] = useState(progress.redTeamScanned ? 100 : 0);

  const handleScan = () => {
    if (scanning) return;
    setScanning(true);
    setScanPercent(15);

    window.setTimeout(() => setScanPercent(52), 240);
    window.setTimeout(() => setScanPercent(86), 520);
    window.setTimeout(() => {
      setScanPercent(100);
      setScanning(false);
      onCompleteScan();
    }, 780);
  };

  const getSeverityTextColor = (severity: SeverityLevel) => {
    switch (severity) {
      case 'Crítica':
        return 'text-[#FF3B5C]';
      case 'Alta':
        return 'text-[#FB923C]';
      case 'Média':
        return 'text-[#FBBF24]';
      default:
        return 'text-[#38BDF8]';
    }
  };

  const foundCount = progress.redTeamFindings.length;
  const totalCount = RED_TEAM_VULNERABILITIES.length;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#FF3B5C] font-semibold">
            <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Laboratório ofensivo simulado</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#E6F4EA]">Red Team</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            Execute a varredura fictícia do alvo lab-web-01 e registre cada
            vulnerabilidade encontrada para pontuar XP.
          </p>
        </div>
        <div className="text-xs text-[#8BA393] tabular-nums">
          Descobertas:{' '}
          <span className="text-[#FF3B5C] font-semibold">
            {foundCount}/{totalCount}
          </span>
        </div>
      </div>

      {/* Scanner Control Panel */}
      <section className="cyber-card-red p-5 cyber-glow-red">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#E6F4EA]">
              Alvo fictício: lab-web-01 (10.0.0.15)
            </h2>
            <p className="mt-1 text-xs text-[#8BA393] leading-relaxed">
              {progress.redTeamScanned
                ? 'Varredura concluída. Analise os achados simulados abaixo e registre cada descoberta.'
                : 'Nenhuma varredura realizada ainda. Inicie a análise para revelar falhas fictícias.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleScan}
            disabled={scanning}
            className="shrink-0 min-h-[46px] px-5 py-2.5 rounded-lg bg-[#FF3B5C] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#FF5773] disabled:opacity-70 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>
              {scanning
                ? 'Executando varredura...'
                : progress.redTeamScanned
                  ? 'Refazer varredura'
                  : 'Executar varredura do laboratório'}
            </span>
          </button>
        </div>

        {(scanning || progress.redTeamScanned) && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] text-[#8BA393] mb-1.5 tabular-nums">
              <span>{scanning ? 'Analisando portas e rotas simuladas...' : 'Varredura finalizada'}</span>
              <span>{scanPercent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#241418] overflow-hidden">
              <div
                className="h-full bg-[#FF3B5C] transition-[width] duration-200 ease-out"
                style={{width: `${scanPercent}%`}}
              />
            </div>
          </div>
        )}
      </section>

      {/* Progress hint toward achievement */}
      <div className="text-xs text-[#8BA393] flex items-center justify-between gap-2 px-1">
        <span>
          Conquista Olho de Águia: registre 3 vulnerabilidades no Red Team.
        </span>
        <span className="tabular-nums text-[#E6F4EA] shrink-0">
          {Math.min(3, foundCount)}/3
        </span>
      </div>

      {/* Vulnerabilities List */}
      {progress.redTeamScanned ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {RED_TEAM_VULNERABILITIES.map((vuln) => {
            const registered = progress.redTeamFindings.includes(vuln.id);
            return (
              <article
                key={vuln.id}
                className={`cyber-card-red p-5 flex flex-col justify-between transition-colors ${
                  registered ? 'border-[#00FF88]/35 bg-[#0F1711]/92' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${getSeverityTextColor(vuln.severity)}`}
                      aria-hidden="true"
                    />
                    <span className={`font-semibold ${getSeverityTextColor(vuln.severity)}`}>
                      Severidade {vuln.severity}
                    </span>
                    <span aria-hidden="true" className="text-[#8BA393]">
                      ·
                    </span>
                    <span className="text-[#00FF88] font-semibold tabular-nums">
                      +{vuln.xpReward} XP
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-[#E6F4EA]">
                    {vuln.title}
                  </h3>
                  <div className="mt-1 text-[11px] text-[#8BA393]">
                    Alvo: {vuln.target}
                  </div>
                  <p className="mt-2.5 text-xs text-[#D6E8DC]/90 leading-relaxed">
                    {vuln.description}
                  </p>
                  <p className="mt-2 text-xs text-[#8BA393] leading-relaxed">
                    Impacto: {vuln.impact}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#FF3B5C]/15">
                  {registered ? (
                    <div className="min-h-[42px] flex items-center gap-2 text-xs font-semibold text-[#00FF88]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Descoberta registrada (+{vuln.xpReward} XP)</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRegisterFinding(vuln.id)}
                      className="w-full min-h-[44px] px-4 py-2 rounded-lg border border-[#FF3B5C]/50 bg-[#FF3B5C]/12 text-[#FF3B5C] text-xs font-semibold hover:bg-[#FF3B5C] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]"
                    >
                      Registrar descoberta
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="cyber-card p-8 text-center text-sm text-[#8BA393]">
          Clique em <strong className="text-[#E6F4EA]">Executar varredura do laboratório</strong>{' '}
          acima para revelar as vulnerabilidades simuladas de treinamento.
        </div>
      )}
    </div>
  );
}
