import { useState, useMemo } from 'react';
import type { User } from '../types';
import { UserCheck, Search, UserPlus, Check } from 'lucide-react';

interface UserSelectorProps {
  users: User[];
  selectedUser: User | null;
  onSelectUser: (user: User) => void;
  onAddUser: (name: string, phone?: string) => Promise<User>;
}

export const UserSelector: React.FC<UserSelectorProps> = ({
  users,
  selectedUser,
  onSelectUser,
  onAddUser,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const filteredUsers = useMemo(() => {
    if (!searchTerm.trim()) return users;
    const term = searchTerm.toLowerCase();
    return users.filter((u) => u.name.toLowerCase().includes(term));
  }, [users, searchTerm]);

  const handleAddNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    try {
      const created = await onAddUser(newName.trim(), newPhone.trim());
      onSelectUser(created);
      setIsAddingNew(false);
      setIsOpen(false);
      setNewName('');
      setNewPhone('');
    } finally {
      setLoading(false);
    }
  };

  // Se já há um usuário salvo/selecionado
  if (selectedUser && !isOpen) {
    return (
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-cyan-100 text-cyan-700 font-bold flex items-center justify-center text-lg shadow-inner">
            {selectedUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="text-left">
            <p className="text-xs text-slate-400 font-medium">Consumidor identificado</p>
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
          className="text-xs font-semibold text-cyan-600 hover:text-cyan-800 px-3 py-1.5 rounded-lg hover:bg-cyan-50 transition-colors"
        >
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 text-left">
      <div className="flex items-center justify-between mb-3">
        <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-cyan-600" />
          Quem está pegando o picolé?
        </label>
        {selectedUser && (
          <button
            onClick={() => setIsOpen(false)}
            className="text-xs text-slate-400 hover:text-slate-600 font-medium"
          >
            Cancelar
          </button>
        )}
      </div>

      {!isAddingNew ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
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
                  className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between hover:bg-cyan-50 transition-colors ${
                    selectedUser?.id === u.id ? 'bg-cyan-50/80 font-bold text-cyan-900' : 'text-slate-700'
                  }`}
                >
                  <span>{u.name}</span>
                  {selectedUser?.id === u.id && <Check className="w-4 h-4 text-cyan-600" />}
                </button>
              ))
            ) : (
              <div className="p-4 text-center text-xs text-slate-500">
                Nenhum colega encontrado com esse nome.
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setIsAddingNew(true);
              setNewName(searchTerm);
            }}
            className="w-full py-2.5 px-3 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Não achou seu nome? Cadastre-se aqui
          </button>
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
              WhatsApp (Opcional, para receber o fechamento):
            </label>
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Ex: 11999998888"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-cyan-500 outline-hidden"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddingNew(false)}
              className="w-1/2 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading || !newName.trim()}
              className="w-1/2 py-2 text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 rounded-xl disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Salvar e Usar'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
