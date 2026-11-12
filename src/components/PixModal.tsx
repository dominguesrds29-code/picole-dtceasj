import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, QrCode } from 'lucide-react';
import { generatePixPayload } from '../utils/pix';
import { formatCurrency } from '../utils/format';
import type { Settings } from '../types';

interface PixModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPayment: () => void;
  quantity: number;
  totalPrice: number;
  settings: Settings;
  userName: string;
}

export const PixModal: React.FC<PixModalProps> = ({
  isOpen,
  onClose,
  onConfirmPayment,
  quantity,
  totalPrice,
  settings,
  userName,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Gerar o payload BR Code Pix
  const pixPayload = generatePixPayload({
    key: settings.pix_key,
    name: settings.pix_name,
    city: settings.pix_city,
    amount: totalPrice,
    description: `Picole ${userName.slice(0, 15)}`,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl relative flex flex-col items-center text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors"
          title="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-3">
          <QrCode className="w-6 h-6" />
        </div>

        <h3 className="text-xl font-bold text-slate-800">Pagamento Pix</h3>
        <p className="text-sm text-slate-500 mt-0.5">
          {quantity}x picolé{quantity > 1 ? 's' : ''} • Total:{' '}
          <span className="font-bold text-emerald-600">{formatCurrency(totalPrice)}</span>
        </p>

        {/* QR CODE CONTAINER */}
        <div className="my-5 p-4 bg-white border-2 border-slate-100 rounded-2xl shadow-inner flex items-center justify-center">
          <QRCodeSVG value={pixPayload} size={190} level="M" />
        </div>

        {/* DETALHES PIX */}
        <div className="w-full bg-slate-50 rounded-2xl p-3 mb-4 text-left text-xs text-slate-600 space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Titular:</span>
            <span className="font-semibold text-slate-700">{settings.pix_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Chave:</span>
            <span className="font-mono font-medium text-slate-700 truncate max-w-[200px]" title={settings.pix_key}>
              {settings.pix_key}
            </span>
          </div>
        </div>

        {/* BOTÃO COPIA E COLA */}
        <button
          onClick={handleCopy}
          className="w-full py-3 px-4 mb-3 rounded-xl border border-emerald-500 bg-emerald-50 text-emerald-700 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-emerald-100 active:scale-98 transition-all"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Código Pix Copiado!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copiar Pix Copia e Cola</span>
            </>
          )}
        </button>

        {/* BOTÃO CONFIRMAR PAGAMENTO */}
        <button
          onClick={onConfirmPayment}
          className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-lg shadow-emerald-600/30 active:scale-98 transition-all"
        >
          Já realizei o Pix! ✨
        </button>
      </div>
    </div>
  );
};
