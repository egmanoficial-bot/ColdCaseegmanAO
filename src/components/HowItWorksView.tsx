import React from 'react';
import {
  ArrowRight,
  HelpCircle,
  Users,
  UserCheck,
  FileText,
  Search,
  Scale,
  ChevronRight,
  FolderOpen
} from 'lucide-react';

const MANILA_FOLDERS_IMG = '/assets/aistudio/manila_folders_stack.jpg';
const FINAL_CTA_BG_IMG = '/assets/aistudio/archive_folders_drawer.jpg';

interface HowItWorksViewProps {
  onExploreCatalog: () => void;
}

export const HowItWorksView: React.FC<HowItWorksViewProps> = ({ onExploreCatalog }) => {
  const envelopePhases = [
    {
      num: '01',
      phase: 'FASE 01',
      title: 'A Ocorrência e o Laudo Médico',
      description:
        'Primeiro contacto com a cena do crime: fotografias de isolamento, exame do médico-legista, hora estimada da morte e recorte inicial de jornal.',
      icon: FileText
    },
    {
      num: '02',
      phase: 'FASE 02',
      title: 'Provas Físicas e Interrogatórios',
      description:
        'Moldes de pegadas, registos de câmaras de vigilância, impressões digitais nos objectos e transcrições completas dos suspeitos.',
      icon: Search
    },
    {
      num: '03',
      phase: 'FASE 03',
      title: 'Folha de Dedução e Veredicto',
      description:
        'Registo formal da acusação pela equipa e abertura do envelope selado com a reconstituição detalhada de como tudo aconteceu.',
      icon: Scale
    }
  ];

  const faqs = [
    {
      q: 'Como pago e recebo o dossiê?',
      a: 'O pagamento é efectuado antecipadamente via Multicaixa Express (942874297) ou Transferência Bancária. Após enviar o comprovativo no WhatsApp (+244 942 957 433), o PDF completo é enviado manualmente em até 24 horas.'
    },
    {
      q: 'É obrigatório imprimir o caso?',
      a: 'Não. O PDF funciona perfeitamente directamente no telemóvel, tablet ou computador. Se preferir a sensação de papel sobre a mesa, também está formatado para impressão em A4.'
    },
    {
      q: 'Porque existem casos com preços diferentes por localização?',
      a: 'Os inquéritos ambientados em Angola contam com edição nacional de tarifa mais acessível em Kwanzas, mantendo o mesmo rigor forense das edições internacionais.'
    },
    {
      q: 'A solução fica visível logo no início do PDF?',
      a: 'Não. A solução está separada no último envelope (Envelope Selado) na secção final, para ser consultada apenas depois de preencher a folha de dedução.'
    },
    {
      q: 'Existem casos gratuitos para experimentar?',
      a: 'Sim. Periodicamente libertamos casos com a etiqueta GRÁTIS (0 Kz) na secção de Casos Gratuitos da página inicial e no Arquivo. Basta abrir o processo e solicitar o PDF gratuitamente pelo WhatsApp, sem pagamento.'
    }
  ];

  return (
    <div className="bg-[#08080B] pb-16">
      {/* 1. BANNER PRINCIPAL CINEMATOGRÁFICO */}
      <section className="relative overflow-hidden border-b border-stone-800/80 bg-[#070709]">
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={MANILA_FOLDERS_IMG}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-55 sm:opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070709] via-[#070709]/90 lg:via-[#070709]/72 to-[#070709]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080B] via-transparent to-[#070709]/65" />
        </div>

        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-12 sm:py-16 lg:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="flex items-start gap-4 sm:gap-5 max-w-2xl">
            <div className="shrink-0 pt-1">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-red-950/55 border border-red-700/45 flex items-center justify-center shadow-[0_8px_24px_rgba(185,28,28,0.22)]">
                <HelpCircle className="w-8 h-8 sm:w-9 sm:h-9 text-red-500" />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-0.5 bg-red-600 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-red-500">
                  GUIA DO INVESTIGADOR
                </span>
              </div>

              <h1
                className="text-3xl sm:text-5xl font-cinzel font-black text-[#F2EFE9] tracking-tight leading-tight uppercase"
                style={{ textWrap: 'balance' }}
              >
                COMO FUNCIONA O <span className="text-red-500">COLD CASE</span>
              </h1>

              <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
                Cada inquérito da COLD CASE é um quebra-cabeça forense concebido para ser jogado fora de ecrãs complexos. Recebe os autos em PDF, analisa laudos médicos, confronta depoimentos e descobre quem cometeu o crime.
              </p>
            </div>
          </div>

          <div className="lg:text-right shrink-0">
            <p className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
              Investigue. Descubra.{' '}
              <span className="relative inline-block text-red-500 italic font-black">
                Resolva.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 12"
                  className="w-full h-2.5 text-red-600 mt-0.5"
                  fill="none"
                >
                  <path
                    d="M3 8.5C36 2.5 82 2 117 6.5"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </p>
          </div>
        </div>
      </section>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 pt-12 space-y-14">
        {/* 2. MODOS DE INVESTIGAÇÃO */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-0.5 bg-red-600 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-red-500">
                  MODOS DE JOGO
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] tracking-tight uppercase">
                ESCOLHA COMO INVESTIGAR
              </h2>
            </div>

            <p className="text-xs font-mono text-stone-400">
              Para sessões a dois, em grupo ou investigação solitária.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-red-700/50 transition-colors p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-[#0A0A0E] border border-stone-800 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-red-500" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-mono font-bold text-red-500 uppercase tracking-wider">
                    Formato 01
                  </span>
                  <h3 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
                    Crime Night a Dois (Em Casal)
                  </h3>
                </div>
              </div>

              <p className="text-sm text-stone-300 leading-relaxed">
                Transforme uma noite comum num debate investigativo. Dividam as fichas dos suspeitos, leiam os depoimentos em voz alta e cruzem hipóteses antes de abrir o veredicto.
              </p>

              <ul className="space-y-3 text-xs sm:text-sm text-stone-400 border-t border-stone-800/80 pt-4">
                <li>
                  <strong className="text-[#F2EFE9]">Divisão de tarefas:</strong> Um analisa o laudo cadavérico e os horários; o outro verifica os álibis e registos das câmaras.
                </li>
                <li>
                  <strong className="text-[#F2EFE9]">Acusação em consenso:</strong> Só abram o Envelope Selado quando ambos concordarem no culpado e no motivo.
                </li>
              </ul>
            </div>

            <div className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-red-700/50 transition-colors p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-[#0A0A0E] border border-stone-800 flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5 text-red-500" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-mono font-bold text-red-500 uppercase tracking-wider">
                    Formato 02
                  </span>
                  <h3 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
                    Investigador Solitário (A Solo)
                  </h3>
                </div>
              </div>

              <p className="text-sm text-stone-300 leading-relaxed">
                Para entusiastas de romances policiais e puzzles lógicos. Sem pressa, com atenção total a cada detalhe toxicológico e geográfico.
              </p>

              <ul className="space-y-3 text-xs sm:text-sm text-stone-400 border-t border-stone-800/80 pt-4">
                <li>
                  <strong className="text-[#F2EFE9]">Linha do tempo minuto a minuto:</strong> Reconstrua os deslocamentos no mapa e confronte os tempos de metabolização.
                </li>
                <li>
                  <strong className="text-[#F2EFE9]">Prova material irrefutável:</strong> Identifique o método, a oportunidade e a falha exacta no álibi do suspeito.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 3. A DINÂMICA DOS ENVELOPES */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-0.5 bg-red-600 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-red-500">
                  PROGRESSÃO NARRATIVA
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] tracking-tight uppercase">
                A DINÂMICA DOS ENVELOPES
              </h2>
            </div>

            <p className="text-xs font-mono text-stone-400">
              Estrutura sequencial sem spoilers; o número de envelopes varia consoante a complexidade do caso.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 items-stretch">
            {envelopePhases.map((item, idx) => {
              const PhaseIcon = item.icon;
              return (
                <div key={item.num} className="relative flex items-stretch">
                  <div className="flex-1 rounded-xl bg-[#111216] border border-stone-800/90 hover:border-red-700/50 transition-colors p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-11 h-11 rounded-full bg-[#0A0A0E] border border-stone-800 flex items-center justify-center shrink-0">
                        <PhaseIcon className="w-5 h-5 text-red-500" />
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-red-950/60 border border-red-800/60 text-[11px] font-mono font-bold text-red-300 uppercase tabular-nums">
                        {item.phase}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-base sm:text-lg font-cinzel font-bold text-[#F2EFE9]">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {idx < envelopePhases.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden lg:flex items-center justify-center -mr-4 ml-1 z-10 text-red-500/80"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. PERGUNTAS FREQUENTES */}
        <section className="space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-0.5 bg-red-600 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-red-500">
                ESCLARECIMENTOS
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] tracking-tight uppercase">
              PERGUNTAS FREQUENTES
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {faqs.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-stone-700 transition-colors p-6 space-y-2.5"
              >
                <div className="text-[11px] font-mono font-bold text-red-500 tabular-nums">
                  0{idx + 1}
                </div>
                <h3 className="text-sm sm:text-base font-cinzel font-bold text-[#F2EFE9]">
                  {item.q}
                </h3>
                <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. CHAMADA FINAL ANTES DO RODAPÉ */}
        <section>
          <div className="relative overflow-hidden rounded-xl border border-stone-800/90 bg-[#0D0A0C]">
            <div className="absolute inset-0 pointer-events-none select-none">
              <img
                src={FINAL_CTA_BG_IMG}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-right opacity-45 sm:opacity-60"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0A080A] via-[#12080A]/90 to-[#0A080A]/35" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A080A]/80 via-transparent to-[#0A080A]/60" />
            </div>

            <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
              <div className="space-y-2.5 max-w-xl">
                <h2
                  className="text-2xl sm:text-3xl font-cinzel font-black text-[#F2EFE9] tracking-tight leading-tight uppercase"
                  style={{ textWrap: 'balance' }}
                >
                  PRONTO PARA ABRIR O SEU{' '}
                  <span className="text-red-600">PRÓXIMO PROCESSO?</span>
                </h2>
                <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                  Explore os inquéritos publicados e solicite o dossiê completo pelo WhatsApp.
                </p>
              </div>

              <button
                onClick={onExploreCatalog}
                type="button"
                className="self-start lg:self-auto inline-flex items-center gap-2.5 px-6 py-4 rounded-lg bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_24px_rgba(185,28,28,0.35)]"
              >
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span>IR PARA O ARQUIVO</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
