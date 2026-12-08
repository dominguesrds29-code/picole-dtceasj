import type { User, Consumption, Settings, UserSummary, MetricsSummary, StockEntry, StockSummary } from '../types';

const STORAGE_USERS = 'picoles_users';
const STORAGE_CONSUMPTIONS = 'picoles_consumptions';
const STORAGE_SETTINGS = 'picoles_settings';
const STORAGE_STOCK = 'picoles_stock_entries';

const defaultSettings: Settings = {
  item_price: 2.0,
  pix_key: 'sua-chave-pix@empresa.com',
  pix_name: 'Responsavel Picoles',
  pix_city: 'SAO PAULO',
  admin_pin: '1234',
};

const initialSampleUsers: User[] = [
  { id: 1, name: 'Ana Oliveira', phone: '11999990001', active: true, created_at: new Date().toISOString() },
  { id: 2, name: 'Carlos Eduardo', phone: '11999990002', active: true, created_at: new Date().toISOString() },
  { id: 3, name: 'Beatriz Santos', phone: '11999990003', active: true, created_at: new Date().toISOString() },
  { id: 4, name: 'Diego Ferreira', phone: '', active: true, created_at: new Date().toISOString() },
  { id: 5, name: 'Fernanda Lima', phone: '11999990005', active: true, created_at: new Date().toISOString() },
];

class ApiClient {
  private useServerApi: boolean | null = null;

  private async detectApi(): Promise<boolean> {
    if (this.useServerApi !== null) return this.useServerApi;
    try {
      const res = await fetch('/api/settings', { method: 'GET' });
      this.useServerApi = res.ok;
    } catch {
      this.useServerApi = false;
    }
    return this.useServerApi;
  }

  // --- LOCAL REPOSITORY FALLBACK ---
  private getLocalUsers(): User[] {
    const raw = localStorage.getItem(STORAGE_USERS);
    if (!raw) {
      localStorage.setItem(STORAGE_USERS, JSON.stringify(initialSampleUsers));
      return initialSampleUsers;
    }
    return JSON.parse(raw);
  }

  private saveLocalUsers(users: User[]) {
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
  }

  private getLocalConsumptions(): Consumption[] {
    const raw = localStorage.getItem(STORAGE_CONSUMPTIONS);
    if (!raw) return [];
    return JSON.parse(raw);
  }

  private saveLocalConsumptions(consumptions: Consumption[]) {
    localStorage.setItem(STORAGE_CONSUMPTIONS, JSON.stringify(consumptions));
  }

  // --- PUBLIC API METHODS ---

  async getSettings(): Promise<Settings> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/settings failed, using local storage fallback', e);
      }
    }

    const raw = localStorage.getItem(STORAGE_SETTINGS);
    if (!raw) {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(defaultSettings));
      return defaultSettings;
    }
    return { ...defaultSettings, ...JSON.parse(raw) };
  }

  async updateSettings(settings: Partial<Settings>): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        });
        if (res.ok) return;
      } catch (e) {
        console.warn('API /api/settings POST failed', e);
      }
    }

    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(updated));
  }

  async getUsers(): Promise<User[]> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/users');
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/users failed, using local fallback', e);
      }
    }

    return this.getLocalUsers().filter((u) => u.active);
  }

  async createUser(name: string, phone?: string, pin?: string): Promise<User> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, pin }),
      });
      if (res.ok) return await res.json();
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Erro ao cadastrar colaborador.');
    }

    const users = this.getLocalUsers();
    const existing = users.find((u) => u.name.toLowerCase() === name.trim().toLowerCase());
    const phoneDigits = (phone || '').replace(/\D/g, '');
    if (phoneDigits) {
      const phoneOwner = users.find(
        (u) =>
          u.active &&
          u.id !== existing?.id &&
          (u.phone || '').replace(/\D/g, '') === phoneDigits
      );
      if (phoneOwner) {
        throw new Error(`Este telefone já está cadastrado para ${phoneOwner.name}.`);
      }
    }

    if (existing) {
      existing.active = true;
      if (phone) existing.phone = phone;
      if (pin) existing.pin = pin;
      this.saveLocalUsers(users);
      return existing;
    }

    const newUser: User = {
      id: Date.now(),
      name: name.trim(),
      phone: phone?.trim() || '',
      pin: pin?.trim() || '',
      active: true,
      created_at: new Date().toISOString(),
    };
    users.push(newUser);
    this.saveLocalUsers(users);
    return newUser;
  }

  async updateUser(userId: number, data: { pin?: string; phone?: string }): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, ...data }),
      });
      if (res.ok) return;
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Erro ao atualizar colaborador.');
    }

    const users = this.getLocalUsers();
    const phoneDigits = (data.phone || '').replace(/\D/g, '');
    if (phoneDigits) {
      const phoneOwner = users.find(
        (u) => u.active && u.id !== userId && (u.phone || '').replace(/\D/g, '') === phoneDigits
      );
      if (phoneOwner) {
        throw new Error(`Este telefone já está cadastrado para ${phoneOwner.name}.`);
      }
    }

    const user = users.find((u) => u.id === userId);
    if (user) {
      if (data.pin !== undefined) user.pin = data.pin;
      if (data.phone !== undefined) user.phone = data.phone;
      this.saveLocalUsers(users);
    }
  }

  async deleteUser(userId: number): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch(`/api/users?id=${userId}`, {
          method: 'DELETE',
        });
        if (res.ok) return;
      } catch (e) {
        console.warn('API /api/users DELETE failed, using local fallback', e);
      }
    }

    const users = this.getLocalUsers();
    const user = users.find((u) => u.id === userId);
    if (user) {
      user.active = false;
      this.saveLocalUsers(users);
    }
  }

  async registerConsumption(data: {
    user_id: number;
    quantity: number;
    payment_method: 'pix_imediato' | 'fiado';
  }): Promise<Consumption> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/consumptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/consumptions POST failed, using local fallback', e);
      }
    }

    const settings = await this.getSettings();
    const users = this.getLocalUsers();
    const user = users.find((u) => u.id === data.user_id);
    const unitPrice = settings.item_price || 2.0;
    const qty = Math.max(1, data.quantity || 1);
    const totalPrice = Number((qty * unitPrice).toFixed(2));
    const isPaid = data.payment_method === 'pix_imediato';

    const newConsumption: Consumption = {
      id: Date.now(),
      user_id: data.user_id,
      user_name: user?.name || 'Desconhecido',
      quantity: qty,
      unit_price: unitPrice,
      total_price: totalPrice,
      payment_method: data.payment_method,
      status: isPaid ? 'pago' : 'pendente',
      paid_at: isPaid ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
    };

    const consumptions = this.getLocalConsumptions();
    consumptions.unshift(newConsumption);
    this.saveLocalConsumptions(consumptions);
    return newConsumption;
  }

  async getConsumptions(userId?: number, limit?: number): Promise<Consumption[]> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const params = new URLSearchParams();
        if (userId) params.set('userId', String(userId));
        if (limit) params.set('limit', String(limit));
        const query = params.toString();
        const url = query ? `/api/consumptions?${query}` : '/api/consumptions';
        const res = await fetch(url);
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/consumptions failed, using local fallback', e);
      }
    }

    const consumptions = this.getLocalConsumptions();
    const filtered = userId ? consumptions.filter((c) => c.user_id === userId) : consumptions;
    return limit ? filtered.slice(0, limit) : filtered;
  }

  async getSummary(): Promise<{ metrics: MetricsSummary; users: UserSummary[] }> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/summary');
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/summary failed, using local fallback', e);
      }
    }

    const allUsers = this.getLocalUsers();
    const consumptions = this.getLocalConsumptions();

    let totalPopsicles = 0;
    let pendingPopsicles = 0;
    let totalPendingAmount = 0;
    let totalPaidAmount = 0;

    const allSummaries: UserSummary[] = allUsers.map((user) => {
      const userConsumptions = consumptions.filter((c) => c.user_id === user.id);
      let total_quantity = 0;
      let pending_quantity = 0;
      let pending_total = 0;
      let paid_quantity = 0;
      let paid_total = 0;
      let last_consumption: string | undefined = undefined;

      userConsumptions.forEach((c) => {
        total_quantity += c.quantity;
        totalPopsicles += c.quantity;

        if (c.status === 'pendente') {
          pending_quantity += c.quantity;
          pending_total += c.total_price;
          pendingPopsicles += c.quantity;
          totalPendingAmount += c.total_price;
        } else {
          paid_quantity += c.quantity;
          paid_total += c.total_price;
          totalPaidAmount += c.total_price;
        }

        if (!last_consumption || new Date(c.created_at) > new Date(last_consumption)) {
          last_consumption = c.created_at;
        }
      });

      return {
        user,
        total_quantity,
        pending_quantity,
        pending_total: Number(pending_total.toFixed(2)),
        paid_quantity,
        paid_total: Number(paid_total.toFixed(2)),
        last_consumption,
      };
    });

    const userSummaries = allSummaries.filter((s) => s.user.active || s.pending_total > 0);

    // Ordenar devedores primeiro
    userSummaries.sort((a, b) => b.pending_total - a.pending_total || a.user.name.localeCompare(b.user.name));

    return {
      metrics: {
        totalPopsicles,
        pendingPopsicles,
        totalPendingAmount: Number(totalPendingAmount.toFixed(2)),
        totalPaidAmount: Number(totalPaidAmount.toFixed(2)),
        activeUsersCount: allUsers.filter((u) => u.active).length,
      },
      users: userSummaries,
    };
  }

  async settleUserDebts(userId: number): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: userId }),
        });
        if (res.ok) return;
      } catch (e) {
        console.warn('API /api/summary POST settle failed, using local fallback', e);
      }
    }

    const consumptions = this.getLocalConsumptions();
    const now = new Date().toISOString();
    consumptions.forEach((c) => {
      if (c.user_id === userId && c.status === 'pendente') {
        c.status = 'pago';
        c.paid_at = now;
      }
    });
    this.saveLocalConsumptions(consumptions);
  }

  private getLocalStockEntries(): StockEntry[] {
    const raw = localStorage.getItem(STORAGE_STOCK);
    if (!raw) return [];
    return JSON.parse(raw);
  }

  private saveLocalStockEntries(entries: StockEntry[]) {
    localStorage.setItem(STORAGE_STOCK, JSON.stringify(entries));
  }

  async getStock(): Promise<StockSummary> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/stock');
        if (res.ok) return await res.json();
      } catch (e) {
        console.warn('API /api/stock failed, using local fallback', e);
      }
    }

    const entries = this.getLocalStockEntries();
    const consumptions = this.getLocalConsumptions();
    const totalAdded = entries.reduce((sum, e) => sum + e.quantity, 0);
    const totalConsumed = consumptions.reduce((sum, c) => sum + c.quantity, 0);

    return {
      currentStock: totalAdded - totalConsumed,
      totalAdded,
      totalConsumed,
      entries,
    };
  }

  async addStock(quantity: number, note?: string, mode: 'add' | 'set' = 'add'): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch('/api/stock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ quantity, note, mode }),
        });
        if (res.ok) return;
      } catch (e) {
        console.warn('API /api/stock POST failed, using local fallback', e);
      }
    }

    const entries = this.getLocalStockEntries();
    const consumptions = this.getLocalConsumptions();
    const totalAdded = entries.reduce((sum, e) => sum + e.quantity, 0);
    const totalConsumed = consumptions.reduce((sum, c) => sum + c.quantity, 0);
    const currentStock = totalAdded - totalConsumed;

    let qtyToInsert = Math.trunc(quantity);
    let finalNote = note?.trim() || '';

    if (mode === 'set') {
      qtyToInsert = Math.trunc(quantity) - currentStock;
      if (qtyToInsert === 0) return;
      if (!finalNote) finalNote = `Ajuste manual para ${Math.trunc(quantity)} na geladeira`;
    } else if (!finalNote) {
      finalNote = qtyToInsert > 0 ? 'Reposição de estoque' : 'Ajuste de saída';
    }

    entries.unshift({
      id: Date.now(),
      quantity: qtyToInsert,
      note: finalNote,
      created_at: new Date().toISOString(),
    });
    this.saveLocalStockEntries(entries);
  }

  async deleteStockEntry(id: number): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      try {
        const res = await fetch(`/api/stock?id=${id}`, { method: 'DELETE' });
        if (res.ok) return;
      } catch (e) {
        console.warn('API /api/stock DELETE failed, using local fallback', e);
      }
    }

    const entries = this.getLocalStockEntries().filter((e) => e.id !== id);
    this.saveLocalStockEntries(entries);
  }

  async resetDatabase(adminPin: string): Promise<void> {
    const hasServer = await this.detectApi();
    if (hasServer) {
      const res = await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_pin: adminPin }),
      });
      if (res.ok) return;
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Erro ao limpar a base de dados.');
    }

    localStorage.setItem(STORAGE_USERS, JSON.stringify([]));
    localStorage.setItem(STORAGE_CONSUMPTIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_STOCK, JSON.stringify([]));
  }
}

export const api = new ApiClient();
