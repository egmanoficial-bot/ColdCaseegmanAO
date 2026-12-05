import React from 'react';
import { ArrowRight } from 'lucide-react';

const MANILA_FOLDERS_IMG = '/assets/aistudio/manila_folders_stack.jpg';

interface HowItWorksViewProps {
  onExploreCatalog: () => void;
}

export const HowItWorksView: React.FC<HowItWorksViewProps> = ({ onExploreCatalog }) => {
  return (
    <div className="pb-16">
      {/* Header Editorial Cinematográfico com Imagem Sobreposta Atrás do Texto */}
      <section className="relative overflow-hidden border-b border-stone-800/90 bg-[#0A0A0C]">
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={MANILA_FOLDERS_IMG}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-55 sm:opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/90 lg:via-[#0A0A0C]/75 to-[#0A0A0C]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-transparent to-[#0A0A0C]/70" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 lg:py-24">
          <div className="max-w-2xl space-y-5">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-red-500">
              Guia do Investigador
            </div>
            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-cinzel font-black text-[#F2EFE9] leading-tight uppercase"
              style={{ textWrap: 'balance' }}
            >
              Como Funciona o COLD CASE
            </h1>
            <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
              Cada inquérito da COLD CASE é um quebra-cabeça forense concebido para ser jogado fora de ecrãs complexos. Recebe os autos em PDF, analisa laudos médicos, confronta depoimentos e descobre quem cometeu o crime.
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 space-y-16">
        {/* Modos de Investigação */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-0 border-b border-stone-800 pb-14">
        <div className="md:pr-10 space-y-5">
          <div className="space-y-1">
            <span className="text-xs font-mono font-bold text-red-500 uppercase">Formato 01</span>
            <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
              Crime Night a Dois (Em Casal)
            </h2>
          </div>

          <p className="text-sm text-stone-300 leading-relaxed">
            Transforme uma noite comum num debate investigativo. Dividam as fichas dos suspeitos, leiam os depoimentos em voz alta e cruzem hipóteses antes de abrir o veredicto.
          </p>

          <ul className="space-y-3 text-xs sm:text-sm text-stone-400 border-t border-stone-800 pt-4">
            <li>
              <strong className="text-[#F2EFE9]">Divisão de tarefas:</strong> Um analisa o laudo cadavérico e os horários; o outro verifica os álibis e registos das câmaras.
            </li>
            <li>
              <strong className="text-[#F2EFE9]">Acusação em consenso:</strong> Só abram o Envelope Selado quando ambos concordarem no culpado e no motivo.
            </li>
          </ul>
        </div>

        <div className="md:pl-10 md:border-l md:border-stone-800 space-y-5">
          <div className="space-y-1">
            <span className="text-xs font-mono font-bold text-stone-400 uppercase">Formato 02</span>
            <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
              Investigador Solitário (A Solo)
            </h2>
          </div>

          <p className="text-sm text-stone-300 leading-relaxed">
            Para entusiastas de romances policiais e puzzles lógicos. Sem pressa, com atenção total a cada detalhe toxicológico e geográfico.
          </p>

          <ul className="space-y-3 text-xs sm:text-sm text-stone-400 border-t border-stone-800 pt-4">
            <li>
              <strong className="text-[#F2EFE9]">Linha do tempo minuto a minuto:</strong> Reconstrua os deslocamentos no mapa e confronte os tempos de metabolização.
            </li>
            <li>
              <strong className="text-[#F2EFE9]">Prova material irrefutável:</strong> Identifique o método, a oportunidade e a falha exacta no álibi do suspeito.
            </li>
          </ul>
        </div>
      </section>

      {/* A Dinâmica dos 3 Envelopes */}
      <section className="space-y-8 border-b border-stone-800 pb-14">
        <div className="space-y-1 max-w-xl">
          <span className="text-xs font-mono uppercase tracking-widest text-stone-400">
            Progressão Narrativa
          </span>
          <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
            A Dinâmica dos 3 Envelopes
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border border-stone-800 bg-[#101014] p-6 space-y-2.5">
            <div className="text-xs font-mono text-amber-400 font-bold uppercase">Fase 01</div>
            <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
              A Ocorrência e o Laudo Médico
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Primeiro contacto com a cena do crime: fotografias de isolamento, exame do médico-legista, hora estimada da morte e recorte inicial de jornal.
            </p>
          </div>

          <div className="border border-stone-800 bg-[#101014] p-6 space-y-2.5">
            <div className="text-xs font-mono text-amber-400 font-bold uppercase">Fase 02</div>
            <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
              Provas Físicas e Interrogatórios
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Moldes de pegadas, registos de câmaras de vigilância, impressões digitais nos objectos e transcrições completas dos suspeitos.
            </p>
          </div>

          <div className="border border-stone-800 bg-[#101014] p-6 space-y-2.5">
            <div className="text-xs font-mono text-red-500 font-bold uppercase">Fase 03</div>
            <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
              Folha de Dedução e Veredicto
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Registo formal da acusação pela equipa e abertura do envelope selado com a reconstituição detalhada de como tudo aconteceu.
            </p>
          </div>
        </div>
      </section>

      {/* Perguntas Frequentes */}
      <section className="space-y-8 border-b border-stone-800 pb-14">
        <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
          Perguntas Frequentes
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
          {[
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
              a: 'Não. A solução está separada no Envelope Selado #03 na última página, para ser consultada apenas depois de preencher a folha de dedução.'
            }
          ].map((item, idx) => (
            <div key={idx} className="space-y-2 border-t border-stone-800 pt-4">
              <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9]">{item.q}</h3>
              <p className="text-sm text-stone-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <div className="bg-[#111116] border border-stone-800 px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <h3 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
            Pronto para abrir o seu próximo processo?
          </h3>
          <p className="text-sm text-stone-400">
            Explore os inquéritos publicados e solicite o dossiê pelo WhatsApp.
          </p>
        </div>

        <button
          onClick={onExploreCatalog}
          type="button"
          className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
        >
          <span>Ir para o Arquivo</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      </div>
    </div>
  );
};
