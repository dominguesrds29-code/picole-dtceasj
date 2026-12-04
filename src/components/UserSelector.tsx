import React, { useState, useMemo, useRef, useEffect } from 'react';
import type { User } from '../types';
import { UserCheck, Search, UserPlus, Check, Lock } from 'lucide-react';
import { formatPhone } from '../utils/format';

interface UserSelectorProps {
  users: User[];
  selectedUser: User | null;
  onSelectUser: (user: User) => void;
  onAddUser: (name: string, phone?: string, pin?: string) => Promise<User>;
  onSelectAvulso?: () => void;
  highlightAlert?: boolean;
}

export const UserSelector: React.FC<UserSelectorProps> = ({
  users,
  selectedUser,
  onSelectUser,
  onAddUser,
  onSelectAvulso,
  highlightAlert = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPin, setNewPin] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (highlightAlert) {
      setIsOpen(true);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  }, [highlightAlert]);

  const filteredUsers = useMemo(() => {
    if (!searchTerm.trim()) return users;
    const term = searchTerm.toLowerCase();
    return users.filter((u) => u.name.toLowerCase().includes(term));
  }, [users, searchTerm]);

  const handleAddNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setFormError(null);
    setLoading(true);
    try {
      const created = await onAddUser(newName.trim(), newPhone.trim(), newPin.trim());
      onSelectUser(created);
      setIsAddingNew(false);
      setIsOpen(false);
      setNewName('');
      setNewPhone('');
      setNewPin('');
    } catch (err: any) {
      setFormError(err.message || 'Erro ao salvar cadastro.');
    } finally {
      setLoading(false);
    }
  };

  // Se já há um usuário salvo/selecionado
  if (selectedUser && !isOpen) {
    const isAvulso =
      selectedUser.name.toLowerCase().includes('avulso') ||
      selectedUser.name.toLowerCase().includes('visitante');

    return (
      <div
        className={`bg-white rounded-2xl p-4 shadow-sm border transition-all duration-300 flex items-center justify-between ${
          highlightAlert
            ? 'ring-2 ring-amber-400 border-amber-400 bg-amber-50/20'
            : 'border-slate-100'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-full font-bold flex items-center justify-center text-lg shadow-inner ${
              isAvulso
                ? 'bg-amber-100 text-amber-700'
                : 'bg-cyan-100 text-cyan-700'
            }`}
          >
            {isAvulso ? '👤' : selectedUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="text-left">
            <p className="text-xs text-slate-400 font-medium">
              {isAvulso ? 'Consumidor Avulso (Pix)' : 'Consumidor identificado'}
            </p>
            <h2 className="text-base font-bold text-slate-800 leading-tight">
              Olá, {selectedUser.name}! 👋
            </h2>
          </div>
        </div>
        <button
          onClick={() => {
            setIsOpen(true);
            setSearchTerm('');
          }}
          className="text-xs font-semibold text-cyan-600 hover:text-cyan-800 px-3 py-1.5 rounded-lg hover:bg-cyan-50 transition-colors cursor-pointer"
        >
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div
      className={`bg-white rounded-3xl p-5 shadow-sm border text-left transition-all duration-300 ${
        highlightAlert
          ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-50/20 shadow-md shadow-amber-500/10'
          : 'border-slate-100'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-cyan-600" />
          Quem está pegando o picolé?
        </label>
        {selectedUser && (
          <button
            onClick={() => setIsOpen(false)}
            className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
          >
            Cancelar
          </button>
        )}
      </div>

      {highlightAlert && (
        <div className="mb-3 p-2.5 rounded-xl bg-amber-100/90 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <span>⚠️</span>
          <span>Selecione ou cadastre seu nome para continuar:</span>
        </div>
      )}

      {!isAddingNew ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Digite seu nome para buscar..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-cyan-500 focus:bg-white transition-all"
              autoFocus={isOpen}
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/50">
            {filteredUsers.length > 0 ? (
              filteredUsers.map((u) => (
                <button
                  key={u.id}
                  onClick={() => {
                    onSelectUser(u);
                    setIsOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between hover:bg-cyan-50 transition-colors cursor-pointer ${
                    selectedUser?.id === u.id
                      ? 'bg-cyan-50/80 font-bold text-cyan-900'
                      : 'text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {u.name}
                    {u.pin ? (
                      <span title="Protegido por PIN">
                        <Lock className="w-3 h-3 text-emerald-500" />
                      </span>
                    ) : null}
                  </span>
                  {selectedUser?.id === u.id && <Check className="w-4 h-4 text-cyan-600" />}
                </button>
              ))
            ) : (
              <div className="p-4 text-center text-xs text-slate-500">
                Nenhum colega encontrado com esse nome.
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <button
              onClick={() => {
                setIsAddingNew(true);
                setNewName(searchTerm);
              }}
              className="w-full py-2.5 px-3 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Não achou seu nome? Cadastre-se aqui
            </button>

            {onSelectAvulso && (
              <button
                type="button"
                onClick={onSelectAvulso}
                className="w-full py-2 px-3 text-xs font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>👤</span>
                <span>Sou Visitante / Consumidor Avulso (apenas Pix)</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleAddNew} className="space-y-3 animate-in fade-in duration-150">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Seu Nome Completo:</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: João da Silva"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-cyan-500 outline-hidden"
              autoFocus
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              WhatsApp (com DDD):
            </label>
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => {
                setFormError(null);
                setNewPhone(formatPhone(e.target.value));
              }}
              placeholder="(12) 99153-5687"
              maxLength={15}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-cyan-500 outline-hidden font-mono"
            />
          </div>

          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              ⚠️ {formError}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              Crie seu PIN de 4 números (para proteger sua conta):
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              required
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Ex: 1234"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-amber-500 outline-hidden font-mono tracking-widest text-center"
            />
            <p className="text-[10px] text-slate-400 mt-0.5">
              Esse PIN será pedido apenas para anotar picolés fiados na sua conta.
            </p>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddingNew(false)}
              className="w-1/2 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading || !newName.trim() || newPin.length !== 4}
              className="w-1/2 py-2 text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 rounded-xl disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Salvando...' : 'Salvar e Usar'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
