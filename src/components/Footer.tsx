import React from 'react';
import { Lock, Bell } from 'lucide-react';
import { AdminUser } from '../types/case';

interface FooterProps {
  onNavigate: (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => void;
  onOpenAdminLogin: () => void;
  adminUser: AdminUser | null;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onOpenAdminLogin,
  adminUser
}) => {
  const currentYear = new Date().getFullYear();
  const whatsappNumber = '244942957433';
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    'Olá! Gostaria de saber mais sobre os casos de investigação criminal da COLD CASE.'
  )}`;
  const newCasesAlertUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    'Olá! Quero ser avisado no WhatsApp sempre que sair um novo caso criminal da COLD CASE.'
  )}`;

  return (
    <footer className="bg-[#070709] border-t border-stone-800/90 pt-14 pb-10 text-stone-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-stone-800/80">
          {/* Identidade Editorial COLD CASE */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/emblem_nav.webp"
                alt="COLD CASE"
                width={38}
                height={38}
                decoding="async"
                className="w-9 h-9 object-cover rounded-full border border-red-800/80 shrink-0"
              />
              <div>
                <div className="text-lg font-black font-cinzel tracking-[0.2em] text-[#F2EFE9]">
                  COLD CASE
                </div>
                <div className="text-[11px] font-mono tracking-widest text-stone-500 uppercase">
                  Investigue. Descubra. Resolva.
                </div>
              </div>
            </div>

            <p className="text-stone-400 text-sm leading-relaxed max-w-md">
              Arquivo de dossiês de investigação criminal para noites a dois, em grupo ou sessões a solo. Histórias policiais fictícias em formato editorial com entrega manual em PDF.
            </p>

            <div className="pt-1 space-y-2.5 font-mono text-xs text-stone-300">
              <div>
                Encomendas via WhatsApp:{' '}
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#F2EFE9] underline decoration-red-700 underline-offset-4 hover:text-red-400 transition-colors"
                >
                  +244 942 957 433
                </a>
              </div>
              <div>
                <a
                  href={newCasesAlertUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-stone-200 hover:text-red-400 border-b border-stone-700 hover:border-red-500 pb-0.5 transition-colors"
                >
                  <Bell className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>Quero ser avisado quando sair um novo caso</span>
                </a>
              </div>
              <div className="text-stone-500">
                Preços em Kwanza (Kz) · Edições em Angola e Internacionais
              </div>
            </div>
          </div>

          {/* Navegação */}
          <div className="md:col-span-2 space-y-3">
            <div className="font-mono font-bold text-stone-300 uppercase tracking-wider text-xs">
              Arquivo
            </div>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  onClick={() => onNavigate('home')}
                  type="button"
                  className="hover:text-[#F2EFE9] transition-colors cursor-pointer text-left"
                >
                  Início
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('catalog')}
                  type="button"
                  className="hover:text-[#F2EFE9] transition-colors cursor-pointer text-left"
                >
                  Arquivo de Casos
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('how-it-works')}
                  type="button"
                  className="hover:text-[#F2EFE9] transition-colors cursor-pointer text-left"
                >
                  Como Funciona
                </button>
              </li>
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#F2EFE9] transition-colors"
                >
                  Atendimento WhatsApp
                </a>
              </li>
            </ul>
          </div>

          {/* Formatos */}
          <div className="md:col-span-2 space-y-3">
            <div className="font-mono font-bold text-stone-300 uppercase tracking-wider text-xs">
              Experiências
            </div>
            <ul className="space-y-2.5 text-xs text-stone-400">
              <li>Crime Night a Dois</li>
              <li>Investigação Solo</li>
              <li>Equipas até 4 Jogadores</li>
              <li>Dinâmica de 3 Envelopes</li>
            </ul>
          </div>

          {/* Pagamento & Entrega */}
          <div className="md:col-span-3 space-y-3 md:border-l md:border-stone-800/80 md:pl-8">
            <div className="font-mono font-bold text-stone-300 uppercase tracking-wider text-xs">
              Pagamento & Entrega
            </div>
            <ul className="space-y-2 text-xs text-stone-400 font-mono">
              <li>
                Multicaixa Express:{' '}
                <span className="text-[#F2EFE9] font-bold select-all tabular-nums">942874297</span>
              </li>
              <li>Transferência Bancária</li>
              <li className="text-stone-500">Envio do PDF em até 24h após comprovativo</li>
              <li className="text-stone-500">Para telemóvel, tablet ou impressão A4</li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-stone-500 font-mono">
          <div>
            © {currentYear} COLD CASE · Obras de ficção policial criadas para entretenimento investigativo.
          </div>
          <div className="flex items-center gap-4">
            <span>WhatsApp Oficial: +244 942 957 433</span>
            <button
              onClick={() => {
                if (adminUser) {
                  onNavigate('admin');
                } else {
                  onOpenAdminLogin();
                }
              }}
              type="button"
              aria-label="Acesso reservado"
              title="Acesso reservado"
              className="p-1 text-stone-700 hover:text-stone-300 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
