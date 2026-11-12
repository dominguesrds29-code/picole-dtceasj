import React, { useState, useEffect, useRef } from 'react';
import { X, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import type { User } from '../types';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onSuccess: () => void;
  onSetPin: (newPin: string) => Promise<void>;
}

export const PinModal: React.FC<PinModalProps> = ({
  isOpen,
  onClose,
  user,
  onSuccess,
  onSetPin,
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSettingNewPin, setIsSettingNewPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setConfirmPin('');
      setError(null);
      setIsSettingNewPin(!user.pin);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleVerifyPin = (enteredPin: string) => {
    if (enteredPin.length === 4) {
      if (enteredPin === user.pin) {
        setError(null);
        onSuccess();
      } else {
        setError('PIN incorreto. Tente novamente.');
        setPin('');
      }
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4) {
      setError('O PIN deve conter exatamente 4 números.');
      return;
    }
    if (confirmPin !== pin) {
      setError('A confirmação do PIN não confere.');
      return;
    }

    setLoading(true);
    try {
      await onSetPin(pin);
      onSuccess();
    } catch (err: any) {
      setError('Erro ao salvar PIN: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl relative flex flex-col items-center text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mb-3 shadow-inner">
          <Lock className="w-6 h-6" />
        </div>

        {!isSettingNewPin ? (
          <div>
            <h3 className="text-lg font-bold text-slate-800">Confirme seu PIN</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Digite o PIN de 4 dígitos de <strong className="text-slate-700">{user.name}</strong> para autorizar o lançamento.
            </p>

            <div className="my-3">
              <input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPin(val);
                  setError(null);
                  if (val.length === 4) {
                    handleVerifyPin(val);
                  }
                }}
                placeholder="••••"
                className="w-40 mx-auto text-center text-3xl tracking-widest font-mono py-2.5 px-4 rounded-2xl border-2 border-slate-200 focus:border-amber-500 focus:bg-amber-50/20 focus:outline-hidden transition-all"
                autoFocus
              />
            </div>

            {error && (
              <div className="mt-2 text-xs text-rose-600 font-semibold flex items-center justify-center gap-1 animate-shake">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}

            <p className="text-[11px] text-slate-400 mt-4">
              Esqueceu seu PIN? Solicite a redefinição com o Administrador.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSaveNewPin} className="w-full">
            <h3 className="text-lg font-bold text-slate-800">Crie seu PIN de 4 dígitos</h3>
            <p className="text-xs text-slate-500 mt-1 mb-3">
              Proteja sua conta para que ninguém anote picolés no seu nome.
            </p>

            <div className="space-y-2.5 text-left text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Novo PIN (4 números):</label>
                <input
                  ref={inputRef}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Ex: 1234"
                  className="w-full text-center text-xl font-mono tracking-widest p-2 rounded-xl border border-slate-200 focus:border-cyan-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">Confirme o PIN:</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Repita os 4 números"
                  className="w-full text-center text-xl font-mono tracking-widest p-2 rounded-xl border border-slate-200 focus:border-cyan-500 focus:outline-hidden"
                />
              </div>

              {error && (
                <div className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || pin.length !== 4 || confirmPin.length !== 4}
                className="w-full mt-3 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-sm shadow-md disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Salvando...' : 'Salvar PIN e Confirmar'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
