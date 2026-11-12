import { X, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatCurrency } from '../utils/format';
import type { Consumption } from '../types';

interface MyHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  consumptions: Consumption[];
  userName: string;
}

export const MyHistoryModal: React.FC<MyHistoryModalProps> = ({
  isOpen,
  onClose,
  consumptions,
  userName,
}) => {
  if (!isOpen) return null;

  const totalPending = consumptions
    .filter((c) => c.status === 'pendente')
    .reduce((sum, c) => sum + c.total_price, 0);

  const totalPendingQty = consumptions
    .filter((c) => c.status === 'pendente')
    .reduce((sum, c) => sum + c.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Meu Histórico</h3>
            <p className="text-xs text-slate-500">{userName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resumo do usuário */}
        <div className="my-3 p-3.5 bg-amber-50 border border-amber-100 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-amber-800 block">Seu saldo a pagar:</span>
            <span className="text-xl font-black text-amber-900">{formatCurrency(totalPending)}</span>
          </div>
          <div className="text-right text-xs text-amber-700 font-medium">
            {totalPendingQty} picolé{totalPendingQty === 1 ? '' : 's'} em aberto
          </div>
        </div>

        {/* Lista de Consumos */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 py-1">
          {consumptions.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              Nenhum picolé registrado ainda! 🍦
            </div>
          ) : (
            consumptions.map((item) => {
              const date = new Date(item.created_at);
              const formattedDate = date.toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    {item.status === 'pago' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-800 text-xs">
                        {item.quantity}x picolé ({item.payment_method === 'pix_imediato' ? 'Pix' : 'Conta'})
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formattedDate}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-bold text-slate-800 text-xs block">
                      {formatCurrency(item.total_price)}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                        item.status === 'pago'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {item.status === 'pago' ? 'Pago' : 'Pendente'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors"
        >
          Fechar
        </button>
      </div>
    </div>
  );
};
