interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const url = new URL(context.request.url);
    const userId = url.searchParams.get('userId');
    const status = url.searchParams.get('status');
    const limit = parseInt(url.searchParams.get('limit') || '500', 10);

    let query = `
      SELECT c.id, c.user_id, u.name as user_name, c.quantity, c.unit_price, c.total_price,
             c.payment_method, c.status, c.paid_at, c.created_at
      FROM consumptions c
      JOIN users u ON u.id = c.user_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (userId) {
      query += ' AND c.user_id = ?';
      params.push(userId);
    }

    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }

    query += ' ORDER BY c.created_at DESC LIMIT ?';
    params.push(limit);

    const { results } = await context.env.DB.prepare(query).bind(...params).all();
    return Response.json(results);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{
      user_id: number;
      quantity?: number;
      payment_method: 'pix_imediato' | 'fiado';
    }>();

    if (!data.user_id) {
      return Response.json({ error: 'user_id é obrigatório' }, { status: 400 });
    }

    const qty = Math.max(1, data.quantity || 1);
    const method = data.payment_method === 'pix_imediato' ? 'pix_imediato' : 'fiado';
    const status = method === 'pix_imediato' ? 'pago' : 'pendente';
    const paidAt = method === 'pix_imediato' ? new Date().toISOString() : null;

    // Buscar preço unitário atual das configurações
    const priceSetting = await context.env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'item_price'"
    ).first();
    const unitPrice = priceSetting ? parseFloat((priceSetting as any).value) : 2.0;
    const totalPrice = Number((qty * unitPrice).toFixed(2));

    const result = await context.env.DB.prepare(`
      INSERT INTO consumptions (user_id, quantity, unit_price, total_price, payment_method, status, paid_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
    `).bind(data.user_id, qty, unitPrice, totalPrice, method, status, paidAt).run();

    return Response.json({
      id: result.meta.last_row_id,
      user_id: data.user_id,
      quantity: qty,
      unit_price: unitPrice,
      total_price: totalPrice,
      payment_method: method,
      status,
      paid_at: paidAt,
      created_at: new Date().toISOString(),
    }, { status: 201 });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{ id: number; status: 'pago' | 'pendente' }>();
    if (!data.id || !data.status) {
      return Response.json({ error: 'id e status são obrigatórios' }, { status: 400 });
    }

    const paidAt = data.status === 'pago' ? new Date().toISOString() : null;
    await context.env.DB.prepare(
      'UPDATE consumptions SET status = ?, paid_at = ? WHERE id = ?'
    ).bind(data.status, paidAt, data.id).run();

    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
