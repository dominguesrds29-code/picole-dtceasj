interface Env {
  DB: D1Database;
}

async function ensureStockTable(db: D1Database) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS stock_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quantity INTEGER NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

async function getStockTotals(db: D1Database) {
  await ensureStockTable(db);
  const addedRow = await db.prepare(
    'SELECT COALESCE(SUM(quantity), 0) as total_added FROM stock_entries'
  ).first();
  const consumedRow = await db.prepare(
    'SELECT COALESCE(SUM(quantity), 0) as total_consumed FROM consumptions'
  ).first();

  const totalAdded = Number((addedRow as any)?.total_added || 0);
  const totalConsumed = Number((consumedRow as any)?.total_consumed || 0);
  const currentStock = totalAdded - totalConsumed;

  return { totalAdded, totalConsumed, currentStock };
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const totals = await getStockTotals(context.env.DB);
    const { results: entries } = await context.env.DB.prepare(
      'SELECT id, quantity, note, created_at FROM stock_entries ORDER BY created_at DESC, id DESC LIMIT 50'
    ).all();

    return Response.json({
      ...totals,
      entries,
    });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{
      quantity: number;
      note?: string;
      mode?: 'add' | 'set';
    }>();

    const rawQty = Number(data.quantity);
    if (!Number.isFinite(rawQty)) {
      return Response.json({ error: 'Quantidade inválida' }, { status: 400 });
    }

    let quantityToInsert = Math.trunc(rawQty);
    let note = data.note ? data.note.trim() : '';

    if (data.mode === 'set') {
      const { currentStock } = await getStockTotals(context.env.DB);
      quantityToInsert = Math.trunc(rawQty) - currentStock;
      if (quantityToInsert === 0) {
        return Response.json({ success: true, unchanged: true });
      }
      if (!note) {
        note = `Ajuste manual para ${Math.trunc(rawQty)} na geladeira`;
      }
    } else {
      if (quantityToInsert === 0) {
        return Response.json({ error: 'A quantidade deve ser diferente de zero' }, { status: 400 });
      }
      if (!note) {
        note = quantityToInsert > 0 ? 'Reposição de estoque' : 'Ajuste de saída';
      }
    }

    const result = await context.env.DB.prepare(
      "INSERT INTO stock_entries (quantity, note, created_at) VALUES (?, ?, datetime('now', 'localtime'))"
    ).bind(quantityToInsert, note).run();

    const totals = await getStockTotals(context.env.DB);

    return Response.json({
      id: result.meta.last_row_id,
      quantity: quantityToInsert,
      note,
      ...totals,
    }, { status: 201 });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  try {
    await ensureStockTable(context.env.DB);
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return Response.json({ error: 'id é obrigatório' }, { status: 400 });
    }

    await context.env.DB.prepare('DELETE FROM stock_entries WHERE id = ?').bind(id).run();
    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
