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
    <footer className="bg-[#060608] border-t border-stone-800/80 pt-14 pb-10 text-stone-400 text-xs">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-stone-800/80">
          {/* Coluna 1: Marca & Propósito */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/emblem_nav.webp"
                alt="COLD CASE"
                width={38}
                height={38}
                decoding="async"
                className="w-9 h-9 object-cover rounded-full border border-red-700/80 shrink-0"
              />
              <div>
                <div className="text-lg font-black font-cinzel tracking-[0.2em] text-[#F2EFE9]">
                  COLD <span className="text-red-500">CASE</span>
                </div>
                <div className="text-[11px] font-mono tracking-widest text-stone-500 uppercase">
                  Pense. Investigue. Resolva.
                </div>
              </div>
            </div>

            <p className="text-stone-400 text-sm leading-relaxed max-w-sm">
              Arquivo profissional de dossiês criminais para investigações a dois, em equipa ou a solo. Entrega manual em PDF com tarifário nacional em Kwanzas.
            </p>

            <a
              href={newCasesAlertUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-stone-300 hover:text-red-400 border-b border-stone-800 hover:border-red-500 pb-0.5 transition-colors font-mono text-xs"
            >
              <Bell className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span>Receber alerta de novos casos</span>
            </a>
          </div>

          {/* Coluna 2: Navegação */}
          <div className="lg:col-span-2 space-y-3">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase tracking-wider text-xs">
              Navegação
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
            </ul>
          </div>

          {/* Coluna 3: Como Funciona */}
          <div className="lg:col-span-3 space-y-3">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase tracking-wider text-xs">
              Experiência de Jogo
            </div>
            <ul className="space-y-2.5 text-xs text-stone-400">
              <li>Crime Night a Dois (Casais)</li>
              <li>Investigador Solitário</li>
              <li>Equipas até 4 Jogadores</li>
              <li>Dinâmica de 3 Envelopes</li>
            </ul>
          </div>

          {/* Coluna 4: Contactos & Pagamento */}
          <div className="lg:col-span-3 space-y-3">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase tracking-wider text-xs">
              Contactos & Pagamento
            </div>
            <ul className="space-y-2 text-xs text-stone-400 font-mono">
              <li>
                WhatsApp:{' '}
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#F2EFE9] underline decoration-red-600 underline-offset-4 hover:text-red-400 transition-colors"
                >
                  +244 942 957 433
                </a>
              </li>
              <li>
                Multicaixa Express:{' '}
                <span className="text-[#F2EFE9] font-bold select-all tabular-nums">942874297</span>
              </li>
              <li>Transferência Bancária (AOA)</li>
              <li className="text-stone-500">Envio manual do PDF até 24h</li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-stone-500 font-mono">
          <div>
            © {currentYear} COLD CASE · Obras de ficção policial criadas para entretenimento investigativo.
          </div>
          <div className="flex items-center gap-4">
            <span>Preços em Kwanza (Kz), Real (R$) e Euro (€) · Angola & Internacional</span>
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
