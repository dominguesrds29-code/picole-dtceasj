import { useState, useEffect, useMemo } from 'react';
import type { Settings, UserSummary, MetricsSummary, Consumption, StockSummary } from '../types';
import { api } from '../services/api';
import { formatCurrency, formatPhone } from '../utils/format';
import {
  X,
  Lock,
  MessageCircle,
  CheckCircle,
  Clock,
  Settings as SettingsIcon,
  Users,
  Search,
  FileSpreadsheet,
  Save,
  Check,
  KeyRound,
  Trash2,
  PackagePlus,
  Snowflake,
  Plus,
  BarChart3,
  Copy,
  Phone,
  UserCog,
} from 'lucide-react';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onUpdateSettings: (newSettings: Settings) => void;
  onRefreshData: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onRefreshData,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<'debitos' | 'usuarios' | 'estoque' | 'extrato' | 'relatorios' | 'config'>('debitos');
  const [usersSearch, setUsersSearch] = useState('');

  const [_loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [userSummaries, setUserSummaries] = useState<UserSummary[]>([]);
  const [allConsumptions, setAllConsumptions] = useState<Consumption[]>([]);
  const [stockSummary, setStockSummary] = useState<StockSummary | null>(null);
  const [stockQty, setStockQty] = useState('');
  const [stockNote, setStockNote] = useState('');
  const [stockMode, setStockMode] = useState<'add' | 'set'>('add');
  const [stockSaving, setStockSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debtFilter, setDebtFilter] = useState<'debtors' | 'paid' | 'all'>('debtors');
  const [debtSort, setDebtSort] = useState<'debt_desc' | 'qty_desc' | 'name_asc' | 'recent_desc'>('debt_desc');

  // Filtros do Extrato Geral
  const [extratoUserId, setExtratoUserId] = useState<string>('all');
  const [extratoMethod, setExtratoMethod] = useState<'all' | 'pix_imediato' | 'fiado'>('all');
  const [extratoStatus, setExtratoStatus] = useState<'all' | 'pago' | 'pendente'>('all');
  const [extratoPeriod, setExtratoPeriod] = useState<'all' | 'today' | '7d' | '30d' | 'custom'>('all');
  const [extratoStartDate, setExtratoStartDate] = useState('');
  const [extratoEndDate, setExtratoEndDate] = useState('');

  // Relatórios e Cobrança
  const [reportPeriod, setReportPeriod] = useState<'all' | 'month' | '30d' | '7d' | 'today'>('month');
  const [copiedBillingId, setCopiedBillingId] = useState<number | 'group' | null>(null);

  // Settings form
  const [formData, setFormData] = useState<Settings>(settings);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);

  // Load summary and consumptions when modal opens or updates
  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [summaryData, consumptionsData, stockData] = await Promise.all([
        api.getSummary(),
        api.getConsumptions(),
        api.getStock(),
      ]);
      setMetrics(summaryData.metrics);
      setUserSummaries(summaryData.users);
      setAllConsumptions(consumptionsData);
      setStockSummary(stockData);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setFormData(settings);
      if (isAuthenticated) {
        loadAdminData();
      }
    } else {
      setPinInput('');
      setPinError(false);
    }
  }, [isOpen, isAuthenticated]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === settings.admin_pin) {
      setIsAuthenticated(true);
      setPinError(false);
      loadAdminData();
    } else {
      setPinError(true);
    }
  };

  const handleSettleUser = async (userSummary: UserSummary) => {
    const confirmMsg = `Confirma que recebeu o pagamento de ${formatCurrency(userSummary.pending_total)} de ${userSummary.user.name}?`;
    if (!window.confirm(confirmMsg)) return;

    await api.settleUserDebts(userSummary.user.id);
    await loadAdminData();
    onRefreshData();
  };

  const handleResetDatabase = async () => {
    const confirmed = window.confirm(
      'ATENÇÃO: Isso vai apagar TODOS os usuários, consumos e registros de estoque da base de dados.\n\nAs configurações (preço, chave Pix e PIN do admin) serão mantidas.\n\nDeseja continuar?'
    );
    if (!confirmed) return;

    const typed = window.prompt('Para confirmar a limpeza da base de dados, digite LIMPAR:');
    if (typed?.trim().toUpperCase() !== 'LIMPAR') {
      if (typed !== null) {
        alert('Confirmação incorreta. A base de dados não foi alterada.');
      }
      return;
    }

    setResettingDb(true);
    try {
      await api.resetDatabase(settings.admin_pin);
      await loadAdminData();
      onRefreshData();
      alert('Base de dados limpa com sucesso! Pronto para começar com os usuários reais.');
    } catch (err: any) {
      alert(err.message || 'Não foi possível limpar a base de dados.');
    } finally {
      setResettingDb(false);
    }
  };

  const buildBillingMessage = (userSummary: UserSummary) => {
    return (
      `Olá ${userSummary.user.name}! Tudo bem?\n\n` +
      `Passando para o fechamento do *Picolé da Hora* 🍦:\n` +
      `Você consumiu *${userSummary.pending_quantity} picolé(s)*, totalizando *${formatCurrency(userSummary.pending_total)}*.\n\n` +
      `Segue a chave Pix para acertar:\n🔑 *${settings.pix_key}*\n(${settings.pix_name})\n\nMuito obrigado!`
    );
  };

  const generateWhatsAppLink = async (userSummary: UserSummary) => {
    let phone = (userSummary.user.phone || '').replace(/\D/g, '');
    if (!phone) {
      const prompted = window.prompt(
        `Digite o WhatsApp de ${userSummary.user.name} com DDD (ex: 12991535687):`
      );
      if (!prompted) return;
      phone = prompted.replace(/\D/g, '');
      if (phone) {
        try {
          await api.updateUser(userSummary.user.id, { phone: formatPhone(phone) });
          await loadAdminData();
        } catch (err: any) {
          alert(err.message || 'Não foi possível salvar este telefone.');
          return;
        }
      }
    }

    if (phone.length <= 11) {
      phone = `55${phone}`;
    }

    const text = encodeURIComponent(buildBillingMessage(userSummary));
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const handleCopyGroupClosing = () => {
    const debtors = userSummaries.filter((u) => u.pending_total > 0);
    if (debtors.length === 0) return;
    const totalPending = debtors.reduce((sum, u) => sum + u.pending_total, 0);
    const lines = debtors.map(
      (u) => `• ${u.user.name}: ${u.pending_quantity} picolé(s) = *${formatCurrency(u.pending_total)}*`
    );
    const msg =
      `🍦 *Fechamento Picolé da Hora*\n\n` +
      lines.join('\n') +
      `\n\n💰 *Total pendente:* ${formatCurrency(totalPending)}\n` +
      `🔑 *Pix:* ${settings.pix_key} (${settings.pix_name})\n\n` +
      `Quem acertar, favor avisar para darmos baixa!`;
    navigator.clipboard.writeText(msg);
    setCopiedBillingId('group');
    setTimeout(() => setCopiedBillingId(null), 2500);
  };

  const handleDeleteUser = async (userSummary: UserSummary) => {
    let warning = `Deseja realmente remover o colaborador ${userSummary.user.name} da lista de picolés?`;
    if (userSummary.pending_total > 0) {
      warning = `⚠️ ATENÇÃO: ${userSummary.user.name} ainda possui ${formatCurrency(userSummary.pending_total)} em picolés pendentes!\n\nDeseja realmente excluir este colaborador da lista da unidade?`;
    }
    if (!window.confirm(warning)) return;

    await api.deleteUser(userSummary.user.id);
    await loadAdminData();
    onRefreshData();
  };

  const handleResetPin = async (userSummary: UserSummary) => {
    const currentPin = userSummary.user.pin ? `(PIN atual: ${userSummary.user.pin})` : '(Sem PIN cadastrado)';
    const newPin = window.prompt(
      `Redefinir PIN de ${userSummary.user.name} ${currentPin}.\nDigite o novo PIN de 4 números (ou deixe em branco para resetar):`,
      userSummary.user.pin || ''
    );
    if (newPin === null) return;
    const cleanPin = newPin.trim();
    if (cleanPin && cleanPin.length !== 4) {
      alert('O PIN deve conter exatamente 4 números.');
      return;
    }
    await api.updateUser(userSummary.user.id, { pin: cleanPin });
    alert(`PIN de ${userSummary.user.name} atualizado com sucesso!`);
    loadAdminData();
    onRefreshData();
  };

  const handleEditPhone = async (userSummary: UserSummary) => {
    const input = window.prompt(
      `Editar WhatsApp de ${userSummary.user.name} (com DDD):`,
      userSummary.user.phone || ''
    );
    if (input === null) return;
    const digits = input.replace(/\D/g, '');
    const formatted = digits ? formatPhone(digits) : '';
    try {
      await api.updateUser(userSummary.user.id, { phone: formatted });
      await loadAdminData();
      onRefreshData();
    } catch (err: any) {
      alert(err.message || 'Erro ao atualizar telefone.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateSettings(formData);
    onUpdateSettings(formData);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2500);
  };

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(stockQty, 10);
    if (isNaN(qty) || (stockMode === 'add' && qty === 0)) {
      alert('Informe uma quantidade válida.');
      return;
    }

    setStockSaving(true);
    try {
      await api.addStock(qty, stockNote, stockMode);
      setStockQty('');
      setStockNote('');
      setStockMode('add');
      await loadAdminData();
    } catch (err: any) {
      alert('Erro ao salvar estoque: ' + err.message);
    } finally {
      setStockSaving(false);
    }
  };

  const handleDeleteStockEntry = async (id: number) => {
    if (!window.confirm('Remover este registro de estoque?')) return;
    await api.deleteStockEntry(id);
    await loadAdminData();
  };

  const filteredUserSummaries = useMemo(() => {
    const list = userSummaries.filter((s) => {
      if (debtFilter === 'debtors' && s.pending_total <= 0) return false;
      if (debtFilter === 'paid' && s.pending_total > 0) return false;
      if (searchTerm && !s.user.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (debtSort === 'debt_desc') {
        return b.pending_total - a.pending_total || a.user.name.localeCompare(b.user.name);
      }
      if (debtSort === 'qty_desc') {
        return b.total_quantity - a.total_quantity || a.user.name.localeCompare(b.user.name);
      }
      if (debtSort === 'recent_desc') {
        const da = a.last_consumption ? new Date(a.last_consumption).getTime() : 0;
        const db = b.last_consumption ? new Date(b.last_consumption).getTime() : 0;
        return db - da || a.user.name.localeCompare(b.user.name);
      }
      return a.user.name.localeCompare(b.user.name);
    });

    return list;
  }, [userSummaries, debtFilter, debtSort, searchTerm]);

  const filteredConsumptions = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return allConsumptions.filter((c) => {
      if (extratoUserId !== 'all' && String(c.user_id) !== extratoUserId) return false;
      if (extratoMethod !== 'all' && c.payment_method !== extratoMethod) return false;
      if (extratoStatus !== 'all' && c.status !== extratoStatus) return false;

      if (extratoPeriod !== 'all') {
        const itemTime = new Date(c.created_at).getTime();
        if (extratoPeriod === 'today' && itemTime < startOfToday) return false;
        if (extratoPeriod === '7d' && itemTime < startOfToday - 6 * 86400000) return false;
        if (extratoPeriod === '30d' && itemTime < startOfToday - 29 * 86400000) return false;
        if (extratoPeriod === 'custom') {
          if (extratoStartDate) {
            const start = new Date(`${extratoStartDate}T00:00:00`).getTime();
            if (itemTime < start) return false;
          }
          if (extratoEndDate) {
            const end = new Date(`${extratoEndDate}T23:59:59`).getTime();
            if (itemTime > end) return false;
          }
        }
      }

      return true;
    });
  }, [
    allConsumptions,
    extratoUserId,
    extratoMethod,
    extratoStatus,
    extratoPeriod,
    extratoStartDate,
    extratoEndDate,
  ]);

  const extratoTotals = useMemo(() => {
    return filteredConsumptions.reduce(
      (acc, c) => {
        acc.qty += c.quantity;
        acc.amount += c.total_price;
        return acc;
      },
      { qty: 0, amount: 0 }
    );
  }, [filteredConsumptions]);

  const hasExtratoFilters =
    extratoUserId !== 'all' ||
    extratoMethod !== 'all' ||
    extratoStatus !== 'all' ||
    extratoPeriod !== 'all';

  const reportData = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const filtered = allConsumptions.filter((c) => {
      if (reportPeriod === 'all') return true;
      const t = new Date(c.created_at).getTime();
      if (reportPeriod === 'today') return t >= startOfToday;
      if (reportPeriod === '7d') return t >= startOfToday - 6 * 86400000;
      if (reportPeriod === '30d') return t >= startOfToday - 29 * 86400000;
      if (reportPeriod === 'month') return t >= startOfMonth;
      return true;
    });

    const hourMap = new Map<number, number>();
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]; // 0=Dom .. 6=Sáb
    const userMap = new Map<
      number,
      { name: string; qty: number; amount: number; pixQty: number; fiadoQty: number }
    >();

    let totalQty = 0;
    let totalAmount = 0;

    filtered.forEach((c) => {
      const d = new Date(c.created_at);
      const hour = d.getHours();
      const weekday = d.getDay();

      totalQty += c.quantity;
      totalAmount += c.total_price;

      hourMap.set(hour, (hourMap.get(hour) || 0) + c.quantity);
      weekdayCounts[weekday] += c.quantity;

      const prev = userMap.get(c.user_id) || {
        name: c.user_name || 'Desconhecido',
        qty: 0,
        amount: 0,
        pixQty: 0,
        fiadoQty: 0,
      };
      prev.qty += c.quantity;
      prev.amount += c.total_price;
      if (c.payment_method === 'pix_imediato') prev.pixQty += c.quantity;
      else prev.fiadoQty += c.quantity;
      userMap.set(c.user_id, prev);
    });

    const hourBars = Array.from(hourMap.entries())
      .map(([hour, qty]) => ({
        hour,
        label: `${String(hour).padStart(2, '0')}h–${String((hour + 1) % 24).padStart(2, '0')}h`,
        qty,
      }))
      .sort((a, b) => a.hour - b.hour);

    const maxHourQty = Math.max(1, ...hourBars.map((h) => h.qty));
    const peakHour = hourBars.reduce(
      (best, cur) => (!best || cur.qty > best.qty ? cur : best),
      null as { hour: number; label: string; qty: number } | null
    );

    const weekdayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const weekdayBars = [1, 2, 3, 4, 5, 6, 0].map((idx) => ({
      day: weekdayLabels[idx],
      qty: weekdayCounts[idx],
    }));
    const maxWeekdayQty = Math.max(1, ...weekdayBars.map((w) => w.qty));

    const topUsers = Array.from(userMap.entries())
      .map(([id, info]) => ({ id, ...info }))
      .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));

    return {
      totalQty,
      totalAmount,
      transactionsCount: filtered.length,
      hourBars,
      maxHourQty,
      peakHour,
      weekdayBars,
      maxWeekdayQty,
      topUsers,
    };
  }, [allConsumptions, reportPeriod]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Lock className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 leading-tight">Área do Responsável</h3>
              <p className="text-xs text-slate-500">Gestão de pagamentos, cobrança e picolés</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TELA DE LOGIN POR PIN */}
        {!isAuthenticated ? (
          <form onSubmit={handlePinSubmit} className="py-12 px-4 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-3xl bg-cyan-50 text-cyan-600 flex items-center justify-center mb-4 shadow-inner">
              <Lock className="w-8 h-8" />
            </div>
            <h4 className="text-lg font-bold text-slate-800">Digite o PIN do Administrador</h4>
            <p className="text-xs text-slate-500 mt-1 mb-6 max-w-xs">
              Acesso exclusivo para quem faz o fechamento e controle da geladeira. (PIN padrão: 1234)
            </p>

            <div className="w-48 mb-4">
              <input
                type="password"
                maxLength={8}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(false);
                }}
                placeholder="PIN"
                className={`w-full text-center text-2xl font-mono tracking-widest py-3 px-4 rounded-2xl border ${
                  pinError ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50'
                } focus:outline-hidden focus:ring-2 focus:ring-cyan-500 focus:bg-white`}
                autoFocus
              />
              {pinError && <p className="text-xs text-rose-600 mt-2 font-medium">PIN incorreto. Tente novamente.</p>}
            </div>

            <button
              type="submit"
              disabled={!pinInput}
              className="py-3 px-8 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm disabled:opacity-50 transition-all shadow-md"
            >
              Entrar
            </button>
          </form>
        ) : (
          /* CONTEÚDO AUTENTICADO */
          <div className="flex-1 flex flex-col min-h-0 pt-3">
            {/* Abas */}
            <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 pb-3 mb-3 text-xs font-semibold shrink-0">
              <button
                onClick={() => setActiveTab('debitos')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'debitos' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Débitos
              </button>
              <button
                onClick={() => setActiveTab('usuarios')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'usuarios' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <UserCog className="w-3.5 h-3.5" />
                Usuários
              </button>
              <button
                onClick={() => setActiveTab('estoque')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'estoque' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" />
                Estoque
                {stockSummary !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                      activeTab === 'estoque'
                        ? 'bg-white/20 text-white'
                        : stockSummary.currentStock > 10
                        ? 'bg-emerald-100 text-emerald-700'
                        : stockSummary.currentStock > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {stockSummary.currentStock}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('extrato')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'extrato' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Extrato
              </button>
              <button
                onClick={() => setActiveTab('relatorios')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'relatorios' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Relatórios
              </button>
              <button
                onClick={() => setActiveTab('config')}
                className={`py-2 px-3 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'config' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                Config
              </button>
              <button
                type="button"
                onClick={handleResetDatabase}
                disabled={resettingDb}
                title="Limpar base de dados (apaga usuários, consumos e estoque)"
                className="ml-auto py-1.5 px-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50/70 transition-colors flex items-center gap-1 shrink-0 cursor-pointer text-[11px] font-medium disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                {resettingDb ? 'Limpando...' : 'Limpar Base'}
              </button>
            </div>

            {/* ABA 1: DÉBITOS E COBRANÇA */}
            {activeTab === 'debitos' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* CARDS DE RESUMO */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-3">
                  <div className="p-3 bg-amber-50 rounded-2xl border border-amber-100">
                    <span className="text-[11px] text-amber-700 font-semibold block">A Receber (Conta)</span>
                    <span className="text-base sm:text-lg font-black text-amber-900">
                      {formatCurrency(metrics?.totalPendingAmount || 0)}
                    </span>
                    <span className="text-[10px] text-amber-600 block mt-0.5">
                      {metrics?.pendingPopsicles || 0} picolés
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                    <span className="text-[11px] text-emerald-700 font-semibold block">Total Recebido</span>
                    <span className="text-base sm:text-lg font-black text-emerald-900">
                      {formatCurrency(metrics?.totalPaidAmount || 0)}
                    </span>
                    <span className="text-[10px] text-emerald-600 block mt-0.5">pagos via Pix</span>
                  </div>

                  <div className="p-3 bg-cyan-50 rounded-2xl border border-cyan-100">
                    <span className="text-[11px] text-cyan-700 font-semibold block">Total Geral</span>
                    <span className="text-base sm:text-lg font-black text-cyan-900">
                      {metrics?.totalPopsicles || 0}
                    </span>
                    <span className="text-[10px] text-cyan-600 block mt-0.5">picolés consumidos</span>
                  </div>
                </div>

                {/* FILTROS E BUSCA */}
                <div className="space-y-2 mb-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Buscar consumidor por nome..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-1 focus:ring-cyan-500 outline-hidden"
                      />
                    </div>
                    <select
                      value={debtSort}
                      onChange={(e) => setDebtSort(e.target.value as any)}
                      className="py-1.5 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium focus:ring-1 focus:ring-cyan-500 outline-hidden"
                      title="Ordenar consumidores"
                    >
                      <option value="debt_desc">Maior débito</option>
                      <option value="qty_desc">Mais picolés</option>
                      <option value="recent_desc">Mais recente</option>
                      <option value="name_asc">Nome (A-Z)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'debtors', label: 'Com débitos' },
                      { id: 'paid', label: 'Quitados' },
                      { id: 'all', label: 'Todos' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDebtFilter(opt.id as any)}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                          debtFilter === opt.id
                            ? 'bg-slate-800 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {(metrics?.totalPendingAmount || 0) > 0 && (
                      <button
                        type="button"
                        onClick={handleCopyGroupClosing}
                        className="ml-auto px-2.5 py-1 rounded-lg font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
                        title="Copiar lista de todos os devedores para colar no grupo do WhatsApp"
                      >
                        {copiedBillingId === 'group' ? (
                          <>
                            <Check className="w-3 h-3" /> Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Fechamento Grupo
                          </>
                        )}
                      </button>
                    )}
                    <span className={`${(metrics?.totalPendingAmount || 0) > 0 ? '' : 'ml-auto'} text-[11px] text-slate-400 font-medium`}>
                      {filteredUserSummaries.length} pessoa{filteredUserSummaries.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {/* LISTA DE DEVEDORES */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {filteredUserSummaries.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      Nenhum consumidor encontrado com esses filtros.
                    </div>
                  ) : (
                    filteredUserSummaries.map((item) => (
                      <div
                        key={item.user.id}
                        className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h5 className="font-bold text-slate-800 text-sm truncate">{item.user.name}</h5>
                            {!item.user.active && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600 shrink-0">
                                Inativo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            <span>
                              {item.pending_quantity} devido{item.pending_quantity === 1 ? '' : 's'} • {item.total_quantity} total
                            </span>
                            {item.pending_total > 0 && (
                              <span className="font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded-md">
                                {formatCurrency(item.pending_total)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              setExtratoUserId(String(item.user.id));
                              setActiveTab('extrato');
                            }}
                            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold transition-all shadow-xs cursor-pointer"
                            title={`Ver extrato de ${item.user.name}`}
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          {item.pending_total > 0 && (
                            <>
                              <button
                                onClick={() => generateWhatsAppLink(item)}
                                className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                                title="Enviar mensagem de cobrança no WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">WhatsApp</span>
                              </button>
                              <button
                                onClick={() => handleSettleUser(item)}
                                className="p-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                                title="Dar baixa em todos os débitos desta pessoa"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Recebido</span>
                              </button>
                            </>
                          )}
                          {item.pending_total === 0 && (
                            <span className="text-emerald-600 font-semibold flex items-center gap-1 text-[11px] bg-emerald-50 px-2 py-1 rounded-lg">
                              <CheckCircle className="w-3.5 h-3.5" /> Quitado
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ABA USUÁRIOS CADASTRADOS */}
            {activeTab === 'usuarios' && (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center gap-2 mb-2.5 text-xs">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Buscar por nome ou telefone..."
                      value={usersSearch}
                      onChange={(e) => setUsersSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-1 focus:ring-cyan-500 outline-hidden"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium shrink-0">
                    {userSummaries.filter((u) => u.user.active).length} ativos
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {userSummaries
                    .filter((s) => {
                      if (!usersSearch.trim()) return true;
                      const term = usersSearch.toLowerCase();
                      return (
                        s.user.name.toLowerCase().includes(term) ||
                        (s.user.phone || '').toLowerCase().includes(term)
                      );
                    })
                    .sort((a, b) => a.user.name.localeCompare(b.user.name))
                    .map((item) => (
                      <div
                        key={item.user.id}
                        className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h5 className="font-bold text-slate-800 text-sm truncate">{item.user.name}</h5>
                            {!item.user.active && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600 shrink-0">
                                Inativo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            <span className="font-mono">
                              {item.user.phone ? item.user.phone : 'Sem telefone'}
                            </span>
                            <span>•</span>
                            <span className={item.user.pin ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                              {item.user.pin ? 'PIN ativo' : 'Sem PIN'}
                            </span>
                            {item.pending_total > 0 && (
                              <>
                                <span>•</span>
                                <span className="font-bold text-amber-700">
                                  Deve {formatCurrency(item.pending_total)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleEditPhone(item)}
                            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold transition-all shadow-xs cursor-pointer"
                            title={`Editar telefone de ${item.user.name}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleResetPin(item)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                            title={`Redefinir PIN de ${item.user.name}`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">PIN</span>
                          </button>
                          {item.user.active && (
                            <button
                              onClick={() => handleDeleteUser(item)}
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold transition-all shadow-xs cursor-pointer"
                              title={`Excluir ${item.user.name} da unidade`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ABA 2: ESTOQUE (ENCHER A GELADEIRA) */}
            {activeTab === 'estoque' && (
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
                {/* Card de Saldo Atual na Geladeira */}
                <div
                  className={`p-4 rounded-2xl border flex items-center justify-between ${
                    (stockSummary?.currentStock ?? 0) > 10
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : (stockSummary?.currentStock ?? 0) > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80 block">
                      Na Geladeira Agora
                    </span>
                    <span className="text-3xl font-black tracking-tight">
                      {stockSummary?.currentStock ?? 0}{' '}
                      <span className="text-sm font-bold">
                        picolé{(stockSummary?.currentStock ?? 0) === 1 ? '' : 's'}
                      </span>
                    </span>
                  </div>
                  <div className="text-right text-[11px] space-y-0.5 opacity-85">
                    <div>
                      Abastecido: <strong>{stockSummary?.totalAdded ?? 0}</strong>
                    </div>
                    <div>
                      Consumido: <strong>{stockSummary?.totalConsumed ?? 0}</strong>
                    </div>
                  </div>
                </div>

                {/* Formulário de Entrada / Ajuste */}
                <form
                  onSubmit={handleSaveStock}
                  className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h5 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                      <PackagePlus className="w-4 h-4 text-cyan-600" />
                      {stockMode === 'add' ? 'Encher a Geladeira' : 'Corrigir Contagem Atual'}
                    </h5>
                    <button
                      type="button"
                      onClick={() => {
                        setStockMode(stockMode === 'add' ? 'set' : 'add');
                        setStockQty('');
                      }}
                      className="text-[11px] font-semibold text-cyan-700 hover:underline cursor-pointer"
                    >
                      {stockMode === 'add' ? 'Definir saldo exato' : 'Voltar para entrada (+)'}
                    </button>
                  </div>

                  {stockMode === 'add' && (
                    <div className="flex gap-1.5">
                      {[10, 20, 50, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setStockQty(String((parseInt(stockQty || '0', 10) || 0) + preset))
                          }
                          className="flex-1 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-cyan-400 hover:bg-cyan-50 text-slate-700 font-bold transition-colors cursor-pointer"
                        >
                          +{preset}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">
                        {stockMode === 'add'
                          ? 'Quantidade que chegou:'
                          : 'Quantidade real na geladeira:'}
                      </label>
                      <input
                        type="number"
                        required
                        value={stockQty}
                        onChange={(e) => setStockQty(e.target.value)}
                        placeholder={stockMode === 'add' ? 'Ex: 50' : 'Ex: 32'}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-bold text-sm focus:ring-2 focus:ring-cyan-500 outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">
                        Observação (opcional):
                      </label>
                      <input
                        type="text"
                        value={stockNote}
                        onChange={(e) => setStockNote(e.target.value)}
                        placeholder="Ex: Caixa Kibon / Atacado"
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-cyan-500 outline-hidden"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={stockSaving || !stockQty}
                    className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {stockSaving
                      ? 'Salvando...'
                      : stockMode === 'add'
                      ? 'Registrar Entrada no Estoque'
                      : 'Atualizar Saldo da Geladeira'}
                  </button>
                </form>

                {/* Histórico de Entradas */}
                <div>
                  <h6 className="font-bold text-slate-700 mb-2">Histórico de Abastecimento</h6>
                  {!stockSummary?.entries || stockSummary.entries.length === 0 ? (
                    <div className="text-center py-6 text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
                      Nenhuma entrada de estoque registrada ainda.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {stockSummary.entries.map((entry) => {
                        const date = new Date(entry.created_at);
                        const formatted = date.toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        return (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-bold text-slate-800">
                                {entry.note || 'Reposição de estoque'}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatted}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-black text-sm px-2 py-0.5 rounded-lg ${
                                  entry.quantity >= 0
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {entry.quantity >= 0 ? `+${entry.quantity}` : entry.quantity}
                              </span>
                              <button
                                onClick={() => handleDeleteStockEntry(entry.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Excluir registro"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 3: EXTRATO GERAL */}
            {activeTab === 'extrato' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Filtros do Extrato */}
                <div className="space-y-2 mb-2.5 text-xs bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <select
                      value={extratoUserId}
                      onChange={(e) => setExtratoUserId(e.target.value)}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-hidden focus:ring-1 focus:ring-cyan-500"
                    >
                      <option value="all">Todos consumidores</option>
                      {userSummaries.map((u) => (
                        <option key={u.user.id} value={String(u.user.id)}>
                          {u.user.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={extratoMethod}
                      onChange={(e) => setExtratoMethod(e.target.value as any)}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-hidden focus:ring-1 focus:ring-cyan-500"
                    >
                      <option value="all">Todas formas</option>
                      <option value="fiado">Na Conta</option>
                      <option value="pix_imediato">Pix na hora</option>
                    </select>

                    <select
                      value={extratoStatus}
                      onChange={(e) => setExtratoStatus(e.target.value as any)}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-hidden focus:ring-1 focus:ring-cyan-500"
                    >
                      <option value="all">Todos status</option>
                      <option value="pendente">Pendente</option>
                      <option value="pago">Pago</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: 'Tudo' },
                      { id: 'today', label: 'Hoje' },
                      { id: '7d', label: '7 dias' },
                      { id: '30d', label: '30 dias' },
                      { id: 'custom', label: 'Data' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setExtratoPeriod(p.id as any)}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                          extratoPeriod === p.id
                            ? 'bg-cyan-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}

                    {hasExtratoFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setExtratoUserId('all');
                          setExtratoMethod('all');
                          setExtratoStatus('all');
                          setExtratoPeriod('all');
                          setExtratoStartDate('');
                          setExtratoEndDate('');
                        }}
                        className="ml-auto text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    )}
                  </div>

                  {extratoPeriod === 'custom' && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <input
                        type="date"
                        value={extratoStartDate}
                        onChange={(e) => setExtratoStartDate(e.target.value)}
                        className="p-1.5 rounded-xl bg-white border border-slate-200 text-xs"
                      />
                      <input
                        type="date"
                        value={extratoEndDate}
                        onChange={(e) => setExtratoEndDate(e.target.value)}
                        className="p-1.5 rounded-xl bg-white border border-slate-200 text-xs"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 text-[11px] text-slate-600">
                    <span>
                      <strong>{filteredConsumptions.length}</strong> registro{filteredConsumptions.length === 1 ? '' : 's'} •{' '}
                      <strong>{extratoTotals.qty}</strong> picolé{extratoTotals.qty === 1 ? '' : 's'}
                    </span>
                    <span className="font-bold text-slate-800">
                      Total: {formatCurrency(extratoTotals.amount)}
                    </span>
                  </div>
                </div>

                {/* Lista do Extrato */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {filteredConsumptions.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-xs">
                      Nenhum consumo encontrado com esses filtros.
                    </div>
                  ) : (
                    filteredConsumptions.map((c) => {
                      const date = new Date(c.created_at);
                      const formatted = date.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{c.user_name}</div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatted} • {c.quantity}x picolé ({c.payment_method === 'pix_imediato' ? 'Pix' : 'Conta'})
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-slate-800 text-xs block">
                              {formatCurrency(c.total_price)}
                            </span>
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                                c.status === 'pago' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {c.status}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ABA 4: RELATÓRIOS (HORÁRIOS E RANKING) */}
            {activeTab === 'relatorios' && (
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 text-xs">
                {/* Filtro de Período */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'month', label: 'Este mês' },
                    { id: '30d', label: '30 dias' },
                    { id: '7d', label: '7 dias' },
                    { id: 'today', label: 'Hoje' },
                    { id: 'all', label: 'Tudo' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setReportPeriod(p.id as any)}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                        reportPeriod === p.id
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Cards de Resumo do Período */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-100">
                    <span className="text-[10px] font-semibold text-cyan-700 block">Consumo no Período</span>
                    <span className="text-lg font-black text-cyan-900">{reportData.totalQty}</span>
                    <span className="text-[10px] text-cyan-600 block">picolés</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                    <span className="text-[10px] font-semibold text-emerald-700 block">Movimentado</span>
                    <span className="text-base sm:text-lg font-black text-emerald-900">
                      {formatCurrency(reportData.totalAmount)}
                    </span>
                    <span className="text-[10px] text-emerald-600 block">
                      {reportData.transactionsCount} registro{reportData.transactionsCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
                    <span className="text-[10px] font-semibold text-amber-700 block">Horário de Pico</span>
                    <span className="text-base sm:text-lg font-black text-amber-900">
                      {reportData.peakHour ? reportData.peakHour.label : '--'}
                    </span>
                    <span className="text-[10px] text-amber-600 block">
                      {reportData.peakHour ? `${reportData.peakHour.qty} picolés` : 'Sem dados'}
                    </span>
                  </div>
                </div>

                {/* Horários de Maior Consumo */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-2">
                  <h6 className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-600" />
                    Horários de Maior Consumo
                  </h6>
                  {reportData.hourBars.length === 0 ? (
                    <p className="text-slate-400 text-center py-3">Sem consumos neste período.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {reportData.hourBars.map((h) => {
                        const pct = Math.round((h.qty / reportData.maxHourQty) * 100);
                        const isPeak = reportData.peakHour?.hour === h.hour;
                        return (
                          <div key={h.hour} className="flex items-center gap-2">
                            <span className="w-16 font-mono text-[11px] font-semibold text-slate-600 shrink-0">
                              {h.label}
                            </span>
                            <div className="flex-1 h-4 bg-white rounded-full border border-slate-200/70 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isPeak ? 'bg-amber-500' : 'bg-cyan-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-8 text-right font-bold text-slate-700 shrink-0">
                              {h.qty}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Dias da Semana */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-2">
                  <h6 className="font-bold text-slate-800">Consumo por Dia da Semana</h6>
                  <div className="grid grid-cols-7 gap-1.5 items-end pt-1">
                    {reportData.weekdayBars.map((w) => {
                      const heightPct = Math.max(8, Math.round((w.qty / reportData.maxWeekdayQty) * 100));
                      return (
                        <div key={w.day} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-700">{w.qty}</span>
                          <div className="w-full h-16 bg-white rounded-lg border border-slate-200/70 flex items-end p-0.5">
                            <div
                              className="w-full bg-cyan-500 rounded-md transition-all"
                              style={{ height: `${w.qty === 0 ? 4 : heightPct}%`, opacity: w.qty === 0 ? 0.25 : 1 }}
                            />
                          </div>
                          <span className="text-[10px] font-semibold text-slate-500">{w.day}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ranking por Pessoa */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-2">
                  <h6 className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-cyan-600" />
                    Consumo por Pessoa (Ranking)
                  </h6>
                  {reportData.topUsers.length === 0 ? (
                    <p className="text-slate-400 text-center py-3">Nenhum consumo neste período.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {reportData.topUsers.map((u, idx) => (
                        <div
                          key={u.id}
                          className="p-2.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-lg font-black text-[11px] flex items-center justify-center shrink-0 ${
                                idx === 0
                                  ? 'bg-amber-100 text-amber-700'
                                  : idx === 1
                                  ? 'bg-slate-200 text-slate-700'
                                  : idx === 2
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {idx + 1}º
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">{u.name}</div>
                              <div className="text-[10px] text-slate-400">
                                Pix: {u.pixQty} • Conta: {u.fiadoQty}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-black text-slate-800">{u.qty} picolés</div>
                            <div className="text-[10px] text-slate-500">{formatCurrency(u.amount)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 5: CONFIGURAÇÕES */}
            {activeTab === 'config' && (
              <form onSubmit={handleSaveSettings} className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-3">
                  <h5 className="font-bold text-slate-800 text-sm">Dados do Picolé & Pix</h5>

                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Preço Unitário do Picolé (R$):
                    </label>
                    <input
                      type="number"
                      step="0.50"
                      min="0.50"
                      value={formData.item_price}
                      onChange={(e) => setFormData({ ...formData, item_price: parseFloat(e.target.value) || 2 })}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Chave Pix:</label>
                    <input
                      type="text"
                      value={formData.pix_key}
                      onChange={(e) => setFormData({ ...formData, pix_key: e.target.value })}
                      placeholder="CPF, E-mail, Celular ou Chave Aleatória"
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Nome do Titular do Pix (sem acento, máx 25 letras):
                    </label>
                    <input
                      type="text"
                      value={formData.pix_name}
                      onChange={(e) => setFormData({ ...formData, pix_name: e.target.value })}
                      placeholder="Ex: Carlos da Silva"
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">Cidade do Titular:</label>
                    <input
                      type="text"
                      value={formData.pix_city}
                      onChange={(e) => setFormData({ ...formData, pix_city: e.target.value })}
                      placeholder="Ex: SAO PAULO"
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                      required
                    />
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-3">
                  <h5 className="font-bold text-slate-800 text-sm">Segurança</h5>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">PIN de Acesso do Admin:</label>
                    <input
                      type="text"
                      maxLength={8}
                      value={formData.admin_pin}
                      onChange={(e) => setFormData({ ...formData, admin_pin: e.target.value })}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-md transition-all"
                >
                  {settingsSaved ? (
                    <>
                      <Check className="w-4 h-4" /> Configurações Salvas!
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" /> Salvar Configurações
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
