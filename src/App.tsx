import { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { api } from './services/api';
import { formatCurrency } from './utils/format';
import type { User, Settings, Consumption } from './types';
import { UserSelector } from './components/UserSelector';
import { PixModal } from './components/PixModal';
import { MyHistoryModal } from './components/MyHistoryModal';
import { AdminModal } from './components/AdminModal';
import { PinModal } from './components/PinModal';
import { RecentActivityTicker } from './components/RecentActivityTicker';
import {
  Lock,
  Plus,
  Minus,
  QrCode,
  BookmarkCheck,
  History,
  CheckCircle2,
  AlertTriangle,
  Download,
  Smartphone,
  X,
} from 'lucide-react';

export function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings>({
    item_price: 2.0,
    pix_key: 'financeiro@empresa.com',
    pix_name: 'Responsavel Picoles',
    pix_city: 'SAO PAULO',
    admin_pin: '1234',
  });

  const [quantity, setQuantity] = useState(1);
  const [isPixModalOpen, setIsPixModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [userConsumptions, setUserConsumptions] = useState<Consumption[]>([]);
  const [recentConsumptions, setRecentConsumptions] = useState<Consumption[]>([]);
  const [isLoadingRecent, setIsLoadingRecent] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallGuide(true);
    }
  };

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [highlightUserSelect, setHighlightUserSelect] = useState(false);
  const [userWarning, setUserWarning] = useState<string | null>(null);

  const userSelectorRef = useRef<HTMLDivElement>(null);

  const loadRecentConsumptions = async () => {
    try {
      const recent = await api.getConsumptions(undefined, 10);
      setRecentConsumptions(recent);
    } catch (e) {
      console.error('Erro ao carregar consumos recentes:', e);
    } finally {
      setIsLoadingRecent(false);
    }
  };

  // Carregar dados iniciais
  const loadInitialData = async () => {
    try {
      const [fetchedUsers, fetchedSettings] = await Promise.all([
        api.getUsers(),
        api.getSettings(),
        loadRecentConsumptions(),
      ]);
      setUsers(fetchedUsers);
      setSettings(fetchedSettings);

      // Recuperar usuário lembrado no celular
      const savedUserId = localStorage.getItem('picoles_last_user_id');
      if (savedUserId) {
        const found = fetchedUsers.find((u) => u.id === Number(savedUserId));
        if (found) {
          setSelectedUser(found);
        }
      }
    } catch (e) {
      console.error('Erro ao carregar dados:', e);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Carregar histórico quando seleciona usuário
  useEffect(() => {
    if (selectedUser) {
      api.getConsumptions(selectedUser.id).then(setUserConsumptions);
      localStorage.setItem('picoles_last_user_id', String(selectedUser.id));
    }
  }, [selectedUser]);

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setFeedbackMessage(null);
    setUserWarning(null);
    setHighlightUserSelect(false);
  };

  const handleAddUser = async (name: string, phone?: string, pin?: string) => {
    const newUser = await api.createUser(name, phone, pin);
    setUsers((prev) => [...prev, newUser]);
    return newUser;
  };

  // Obter ou criar usuário para compra avulsa
  const getOrCreateAvulsoUser = async (): Promise<User> => {
    const existing = users.find(
      (u) =>
        u.name.toLowerCase() === 'visitante / avulso' ||
        u.name.toLowerCase() === 'consumidor avulso' ||
        u.name.toLowerCase() === 'visitante'
    );
    if (existing) return existing;
    const created = await handleAddUser('Visitante / Avulso');
    return created;
  };

  const handleSelectAvulso = async () => {
    const avulso = await getOrCreateAvulsoUser();
    setSelectedUser(avulso);
    setHighlightUserSelect(false);
    setUserWarning(null);
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.75 },
    });
  };

  const totalPrice = Number((quantity * (settings.item_price || 2.0)).toFixed(2));

  // AÇÃO 1: Anotar na conta (Fiado) - Pede PIN
  const handleRegisterFiado = async () => {
    if (!selectedUser) {
      setUserWarning('Por favor, selecione quem está pegando o picolé acima para anotar na conta!');
      setHighlightUserSelect(true);
      userSelectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => setHighlightUserSelect(false), 3500);
      return;
    }

    if (
      selectedUser.name.toLowerCase().includes('avulso') ||
      selectedUser.name.toLowerCase().includes('visitante')
    ) {
      setUserWarning('Para anotar fiado, selecione seu nome cadastrado na empresa (visitante apenas no Pix).');
      setHighlightUserSelect(true);
      userSelectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => setHighlightUserSelect(false), 3500);
      return;
    }

    setUserWarning(null);
    setIsPinModalOpen(true);
  };

  const confirmRegisterFiado = async () => {
    if (!selectedUser) return;
    setIsPinModalOpen(false);
    setIsSubmitting(true);
    try {
      await api.registerConsumption({
        user_id: selectedUser.id,
        quantity,
        payment_method: 'fiado',
      });

      triggerConfetti();
      setFeedbackMessage(`Anotado na conta de ${selectedUser.name}! Bom picolé! 🍦😋`);
      setQuantity(1);

      // Atualiza histórico e letreiro
      const [updated] = await Promise.all([
        api.getConsumptions(selectedUser.id),
        loadRecentConsumptions(),
      ]);
      setUserConsumptions(updated);

      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err: any) {
      alert('Erro ao anotar: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPin = async (newPin: string) => {
    if (!selectedUser) return;
    await api.updateUser(selectedUser.id, { pin: newPin });
    const updatedUser = { ...selectedUser, pin: newPin };
    setSelectedUser(updatedUser);
    setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? updatedUser : u)));
  };

  // Abrir Modal de Pix (permite avulso caso não tenha selecionado ninguém)
  const handleOpenPix = async () => {
    setUserWarning(null);
    if (!selectedUser) {
      const avulso = await getOrCreateAvulsoUser();
      setSelectedUser(avulso);
      setIsPixModalOpen(true);
      return;
    }
    setIsPixModalOpen(true);
  };

  // AÇÃO 2: Confirmar pagamento Pix
  const handleConfirmPixPayment = async () => {
    if (!selectedUser) return;

    setIsSubmitting(true);
    try {
      await api.registerConsumption({
        user_id: selectedUser.id,
        quantity,
        payment_method: 'pix_imediato',
      });

      setIsPixModalOpen(false);
      triggerConfetti();
      setFeedbackMessage(`Pix registrado com sucesso! Obrigado, ${selectedUser.name}! ✨🍦`);
      setQuantity(1);

      const [updated] = await Promise.all([
        api.getConsumptions(selectedUser.id),
        loadRecentConsumptions(),
      ]);
      setUserConsumptions(updated);

      setTimeout(() => setFeedbackMessage(null), 4000);
    } catch (err: any) {
      alert('Erro ao confirmar Pix: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-cyan-500/10 via-slate-50 to-slate-100 flex flex-col justify-between p-4 sm:p-6 max-w-md mx-auto">
      {/* BARRA SUPERIOR */}
      <header className="flex items-center justify-between pt-1 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-cyan-600/10 border border-cyan-200 text-white flex items-center justify-center shadow-xs overflow-hidden p-1">
            <img src="/picole.png" alt="Picolé" className="h-full object-contain" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-800 tracking-tight leading-none">
              Picolé da Hora
            </h1>
            <span className="text-[11px] font-semibold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-full inline-block mt-0.5 border border-cyan-100">
              {formatCurrency(settings.item_price)} a unidade
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleInstallClick}
            className="p-2.5 rounded-xl bg-white text-cyan-600 hover:text-cyan-800 shadow-xs border border-slate-200/80 hover:bg-cyan-50 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            title="Instalar no celular (adicionar à tela inicial)"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Instalar</span>
          </button>

          <button
            onClick={() => setIsAdminModalOpen(true)}
            className="p-2.5 rounded-xl bg-white text-slate-500 hover:text-slate-800 shadow-xs border border-slate-200/80 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Área do Responsável"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ÁREA PRINCIPAL */}
      <main className="space-y-4 my-auto py-2">
        {/* IDENTIFICAÇÃO DO USUÁRIO */}
        <div ref={userSelectorRef}>
          <UserSelector
            users={users}
            selectedUser={selectedUser}
            onSelectUser={handleSelectUser}
            onAddUser={handleAddUser}
            onSelectAvulso={handleSelectAvulso}
            highlightAlert={highlightUserSelect}
          />
        </div>

        {/* ALERTA DE SELEÇÃO DE USUÁRIO */}
        {userWarning && (
          <div className="bg-amber-500 text-white p-3.5 rounded-2xl shadow-lg shadow-amber-500/20 flex items-center gap-2.5 animate-in slide-in-from-top duration-200">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <p className="text-xs sm:text-sm font-bold leading-snug">{userWarning}</p>
          </div>
        )}

        {/* FEEDBACK DE SUCESSO */}
        {feedbackMessage && (
          <div className="bg-emerald-500 text-white p-4 rounded-2xl shadow-lg shadow-emerald-500/30 flex items-center gap-3 animate-in slide-in-from-top duration-300">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <p className="text-xs sm:text-sm font-bold leading-snug">{feedbackMessage}</p>
          </div>
        )}

        {/* CONTADOR DE PICOLÉS */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 text-center relative overflow-hidden">
          <div className="flex justify-center mb-3 select-none">
            <img
              src="/picole.png"
              alt="Picolé"
              className="h-32 object-contain drop-shadow-md hover:scale-105 transition-transform duration-300"
            />
          </div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Quantos você está pegando?
          </p>

          {/* CONTROLE DE QUANTIDADE */}
          <div className="flex items-center justify-center gap-4 my-3">
            <button
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center disabled:opacity-40 transition-all active:scale-90 cursor-pointer"
            >
              <Minus className="w-5 h-5" />
            </button>

            <div className="min-w-[60px]">
              <span className="text-4xl font-black text-slate-800 tracking-tight">
                {quantity}
              </span>
            </div>

            <button
              onClick={() => setQuantity((q) => q + 1)}
              className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition-all active:scale-90 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* VALOR TOTAL */}
          <div className="mt-3 pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-400 block font-medium">Valor Total:</span>
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {formatCurrency(totalPrice)}
            </span>
          </div>
        </div>

        {/* BOTÕES DE AÇÃO PRINCIPAL */}
        <div className="space-y-2.5 pt-1">
          {/* AVISO DE GUIA QUANDO NENHUM USUÁRIO ESTÁ SELECIONADO */}
          {!selectedUser && (
            <div
              onClick={() => {
                setHighlightUserSelect(true);
                userSelectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => setHighlightUserSelect(false), 3000);
              }}
              className="p-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-semibold flex items-center justify-between cursor-pointer hover:bg-amber-100/70 transition-all shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="text-base animate-bounce">👆</span>
                <span>Selecione seu nome acima para anotar na conta</span>
              </div>
              <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold uppercase">
                Passo 1
              </span>
            </div>
          )}

          {/* BOTÃO 1: ANOTAR NA CONTA (FIADO) */}
          <button
            onClick={handleRegisterFiado}
            disabled={isSubmitting}
            className="w-full py-4 px-5 rounded-2xl bg-amber-500 hover:bg-amber-600 active:scale-98 text-white font-extrabold text-base shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer"
          >
            <BookmarkCheck className="w-5 h-5" />
            <span>
              {isSubmitting ? 'Anotando...' : 'Anotar na Conta (Pagar Depois)'}
            </span>
          </button>

          {/* BOTÃO 2: PAGAR AGORA NO PIX */}
          <button
            onClick={handleOpenPix}
            disabled={isSubmitting}
            className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-extrabold text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer"
          >
            <QrCode className="w-5 h-5" />
            <span>
              {isSubmitting
                ? 'Processando...'
                : `Pagar Agora no Pix (${formatCurrency(totalPrice)})`}
            </span>
          </button>
        </div>

        {/* LINK HISTÓRICO DO USUÁRIO */}
        {selectedUser && (
          <div className="text-center pt-2">
            <button
              onClick={() => setIsHistoryModalOpen(true)}
              className="text-xs text-slate-500 hover:text-slate-800 font-semibold inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg hover:bg-white/60 transition-colors"
            >
              <History className="w-3.5 h-3.5 text-cyan-600" />
              Ver meu histórico / saldo em aberto
            </button>
          </div>
        )}
      </main>

      {/* RODAPÉ */}
      <footer className="pt-3 pb-2">
        <RecentActivityTicker
          consumptions={recentConsumptions}
          isLoading={isLoadingRecent}
        />
      </footer>

      {/* GUIA DE INSTALAÇÃO NO CELULAR */}
      {showInstallGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl relative text-left">
            <button
              onClick={() => setShowInstallGuide(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 bg-cyan-100 text-cyan-600 rounded-2xl flex items-center justify-center mb-3">
              <Smartphone className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Instalar no celular</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Tenha o <strong>Picolé da Hora</strong> na sua tela inicial como um app sem precisar digitar o link!
            </p>
            <div className="space-y-3 text-xs text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <div>
                <strong className="text-slate-900 block mb-0.5">🍏 No iPhone (Safari):</strong>
                Toque no botão de <strong>Compartilhar</strong> (quadrado com seta para cima) e escolha <strong>"Adicionar à Tela de Início"</strong>.
              </div>
              <div className="border-t border-slate-200/60 pt-2.5">
                <strong className="text-slate-900 block mb-0.5">🤖 No Android (Chrome):</strong>
                Toque nos <strong>3 pontinhos</strong> do navegador e escolha <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong>.
              </div>
            </div>
            <button
              onClick={() => setShowInstallGuide(false)}
              className="mt-4 w-full py-3 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-sm rounded-xl cursor-pointer"
            >
              Entendido! 👍
            </button>
          </div>
        </div>
      )}

      {/* MODAL PIX */}
      {selectedUser && (
        <PixModal
          isOpen={isPixModalOpen}
          onClose={() => setIsPixModalOpen(false)}
          onConfirmPayment={handleConfirmPixPayment}
          quantity={quantity}
          totalPrice={totalPrice}
          settings={settings}
          userName={selectedUser.name}
        />
      )}

      {/* MODAL HISTÓRICO PESSOAL */}
      {selectedUser && (
        <MyHistoryModal
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          consumptions={userConsumptions}
          userName={selectedUser.name}
        />
      )}

      {/* MODAL PIN DE SEGURANÇA */}
      {selectedUser && (
        <PinModal
          isOpen={isPinModalOpen}
          onClose={() => setIsPinModalOpen(false)}
          user={selectedUser}
          onSuccess={confirmRegisterFiado}
          onSetPin={handleSetPin}
        />
      )}

      {/* MODAL ADMINISTRADOR */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        onRefreshData={() => {
          loadRecentConsumptions();
          if (selectedUser) {
            api.getConsumptions(selectedUser.id).then(setUserConsumptions);
          }
        }}
      />
    </div>
  );
}

export default App;
