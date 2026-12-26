import {useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  Eye,
  EyeOff,
  Lightbulb,
} from 'lucide-react';
import {
  GLOSSARY_ITEMS,
  IMPROVEMENT_TIPS,
  MISSION_GUIDES,
  TUTORIAL_MODULES,
} from '../data/tutorialData';
import type {TutorialModuleDef} from '../data/tutorialData';
import type {GameProgress, ViewId} from '../types/game';

interface TutorialViewProps {
  progress: GameProgress;
  onToggleReadModule: (moduleId: string) => void;
  onPractice: (view: ViewId, missionId?: string) => void;
  onOpenPresentation: () => void;
}

export function TutorialView({
  progress,
  onToggleReadModule,
  onPractice,
  onOpenPresentation,
}: TutorialViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    TUTORIAL_MODULES[0].id
  );
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  const readCount = progress.tutorialReadModules.length;
  const totalModules = TUTORIAL_MODULES.length;
  const readPercent = Math.round((readCount / totalModules) * 100);

  const getAccentClasses = (accent: TutorialModuleDef['accent']) => {
    switch (accent) {
      case 'red':
        return {
          card: 'bento-card-red',
          label: 'text-[#FF3B5C]',
          btn: 'bg-[#FF3B5C] text-white hover:bg-[#FF5773]',
        };
      case 'blue':
        return {
          card: 'bento-card-blue',
          label: 'text-[#38BDF8]',
          btn: 'bg-[#38BDF8] text-[#051018] hover:bg-[#62CEFA]',
        };
      case 'amber':
        return {
          card: 'bento-card-amber',
          label: 'text-[#FBBF24]',
          btn: 'bg-[#FBBF24] text-[#1A1200] hover:bg-[#FCD34D]',
        };
      default:
        return {
          card: 'bento-card',
          label: 'text-[#00FF88]',
          btn: 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]',
        };
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Header & Progress */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#00FF88] font-semibold">
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Guia completo para iniciantes</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#E6F4EA]">Tutorial</h1>
          <p className="text-sm text-[#8BA393] mt-1 max-w-2xl">
            Aprenda os fundamentos de cada módulo da simulação fictícia, com exemplos
            práticos, glossário rápido e dicas para evoluir com segurança.
          </p>
          <button
            type="button"
            onClick={onOpenPresentation}
            className="mt-3 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#00FF88]/30 bg-[#0F1611] text-[#00FF88] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00FF88]/12 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            <span>Ver apresentação</span>
          </button>
        </div>

        <div className="cyber-card px-4 py-2.5 shrink-0">
          <div className="text-[11px] text-[#8BA393]">Progresso de leitura</div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="text-base font-bold text-[#00FF88] tabular-nums">
              {readCount}/{totalModules}
            </span>
            <span className="text-xs text-[#8BA393] tabular-nums">
              módulos ({readPercent}%)
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-32 rounded-full bg-[#172119] overflow-hidden">
            <div
              className="h-full bg-[#00FF88] transition-[width] duration-300"
              style={{width: `${readPercent}%`}}
            />
          </div>
        </div>
      </div>

      {/* Expandable Bento Modules */}
      <section aria-label="Módulos do tutorial">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-start">
          {TUTORIAL_MODULES.map((mod) => {
            const isExpanded = expandedId === mod.id;
            const isRead = progress.tutorialReadModules.includes(mod.id);
            const theme = getAccentClasses(mod.accent);

            return (
              <article
                key={mod.id}
                className={`${mod.spanClass} ${theme.card} overflow-hidden ${
                  isRead ? 'border-[#00FF88]/35' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : mod.id)}
                  aria-expanded={isExpanded}
                  className="w-full p-4 sm:p-5 text-left flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00FF88]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span className={`font-semibold ${theme.label}`}>
                        {mod.order}. {mod.category}
                      </span>
                      <span aria-hidden="true" className="text-[#8BA393]">
                        ·
                      </span>
                      <span
                        className={`font-medium ${
                          isRead ? 'text-[#00FF88]' : 'text-[#8BA393]'
                        }`}
                      >
                        {isRead ? 'Lido' : 'Não lido'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-[#E6F4EA] leading-snug">
                      {mod.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#8BA393] leading-relaxed">
                      {mod.summary}
                    </p>
                  </div>

                  <span className="text-[#8BA393] shrink-0 mt-1">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#00FF88]/12 space-y-3 text-xs leading-relaxed">
                    <div className="space-y-2 text-[#D6E8DC]">
                      {mod.explanation.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>

                    <div className="rounded-lg bg-[#090E0A] border border-[#00FF88]/15 p-3">
                      <div className="text-[10.5px] font-semibold text-[#8BA393]">
                        Exemplo prático no jogo
                      </div>
                      <p className="mt-1 text-[#E6F4EA]">{mod.exampleText}</p>
                      {mod.exampleCommand && (
                        <code className="mt-2 inline-block px-2 py-0.5 rounded bg-[#00FF88]/10 text-[#00FF88] text-[11px]">
                          {mod.exampleCommand}
                        </code>
                      )}
                    </div>

                    <div className="rounded-lg bg-[#0D1610] border border-[#00FF88]/20 p-3 flex items-start gap-2">
                      <Lightbulb
                        className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <p className="text-[#B8D4C2]">
                        <strong className="text-[#E6F4EA]">Dica:</strong> {mod.tip}
                      </p>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onPractice(mod.practiceAction.view, mod.practiceAction.missionId)
                        }
                        className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${theme.btn}`}
                      >
                        <span>{mod.practiceLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleReadModule(mod.id)}
                        className={`min-h-[42px] px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                          isRead
                            ? 'border-[#00FF88]/40 bg-[#00FF88]/10 text-[#00FF88]'
                            : 'border-[#00FF88]/20 text-[#E6F4EA] hover:bg-[#00FF88]/10'
                        }`}
                      >
                        {isRead ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Marcado como lido</span>
                          </>
                        ) : (
                          <>
                            <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Marcar como lido</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Dicas para Melhorar */}
      <section className="cyber-card p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#E6F4EA]">
          <Lightbulb className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
          <span>Dicas para melhorar</span>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {IMPROVEMENT_TIPS.map((tip) => (
            <div
              key={tip.title}
              className="rounded-lg border border-[#00FF88]/14 bg-[#0A100B] p-3.5"
            >
              <h3 className="text-xs font-bold text-[#00FF88]">{tip.title}</h3>
              <p className="mt-1.5 text-xs text-[#B8D4C2] leading-relaxed">{tip.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Guia por Missão (com dica opcional sem entregar checklist) */}
      <section className="cyber-card p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#E6F4EA]">
          <Compass className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
          <span>Guia por missão</span>
        </div>
        <p className="mt-1 text-xs text-[#8BA393]">
          Entenda o objetivo e o princípio de cada missão. Precisa de um empurrão? Use o
          botão para revelar a dica.
        </p>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MISSION_GUIDES.map((guide) => {
            const shown = Boolean(revealedHints[guide.missionId]);
            return (
              <div
                key={guide.missionId}
                className="rounded-lg border border-[#00FF88]/15 bg-[#0A100B] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#E6F4EA]">
                    {guide.number}. {guide.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#D6E8DC] leading-relaxed">
                    <strong className="text-[#8BA393]">Objetivo:</strong> {guide.objective}
                  </p>
                  <p className="mt-1 text-xs text-[#B8D4C2] leading-relaxed">
                    <strong className="text-[#8BA393]">Princípio:</strong>{' '}
                    {guide.principle}
                  </p>
                  {shown && (
                    <div className="mt-2.5 rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/8 p-2.5 text-xs text-[#FDE68A] leading-relaxed">
                      {guide.hint}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setRevealedHints((prev) => ({
                      ...prev,
                      [guide.missionId]: !prev[guide.missionId],
                    }))
                  }
                  className="self-start min-h-[38px] px-3 py-1.5 rounded-lg border border-[#FBBF24]/35 text-[#FBBF24] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FBBF24]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                  {shown ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ocultar dica</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ver dica</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Glossário Rápido */}
      <section className="cyber-card p-5">
        <h2 className="text-sm font-bold text-[#E6F4EA]">Glossário rápido</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {GLOSSARY_ITEMS.map((item) => (
            <div
              key={item.term}
              className="rounded-lg border border-[#00FF88]/12 bg-[#0A100B] p-3"
            >
              <dt className="text-xs font-bold text-[#00FF88]">{item.term}</dt>
              <dd className="mt-1 text-[11.5px] text-[#B8D4C2] leading-relaxed">
                {item.definition}
              </dd>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
