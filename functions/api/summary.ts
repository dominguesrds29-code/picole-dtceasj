interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    // 1. Métricas gerais
    const metricsRaw = await context.env.DB.prepare(`
      SELECT 
        COALESCE(SUM(quantity), 0) as total_popsicles,
        COALESCE(SUM(CASE WHEN status = 'pendente' THEN quantity ELSE 0 END), 0) as pending_popsicles,
        COALESCE(SUM(CASE WHEN status = 'pendente' THEN total_price ELSE 0 END), 0) as total_pending_amount,
        COALESCE(SUM(CASE WHEN status = 'pago' THEN total_price ELSE 0 END), 0) as total_paid_amount
      FROM consumptions
    `).first();

    // 2. Resumo por usuário (quem deve, quantos picolés pendentes, etc.)
    const { results: userSummaries } = await context.env.DB.prepare(`
      SELECT 
        u.id,
        u.name,
        u.phone,
        u.pin,
        u.active,
        COALESCE(SUM(c.quantity), 0) as total_quantity,
        COALESCE(SUM(CASE WHEN c.status = 'pendente' THEN c.quantity ELSE 0 END), 0) as pending_quantity,
        COALESCE(SUM(CASE WHEN c.status = 'pendente' THEN c.total_price ELSE 0 END), 0) as pending_total,
        COALESCE(SUM(CASE WHEN c.status = 'pago' THEN c.quantity ELSE 0 END), 0) as paid_quantity,
        COALESCE(SUM(CASE WHEN c.status = 'pago' THEN c.total_price ELSE 0 END), 0) as paid_total,
        MAX(c.created_at) as last_consumption
      FROM users u
      LEFT JOIN consumptions c ON c.user_id = u.id
      GROUP BY u.id, u.name, u.phone, u.pin, u.active
      HAVING u.active = 1 OR COALESCE(SUM(CASE WHEN c.status = 'pendente' THEN c.total_price ELSE 0 END), 0) > 0
      ORDER BY pending_total DESC, u.name COLLATE NOCASE ASC
    `).all();

    const formattedUsers = userSummaries.map((row: any) => ({
      user: {
        id: row.id,
        name: row.name,
        phone: row.phone,
        pin: row.pin,
        active: row.active === 1,
      },
      total_quantity: Number(row.total_quantity || 0),
      pending_quantity: Number(row.pending_quantity || 0),
      pending_total: Number(row.pending_total || 0),
      paid_quantity: Number(row.paid_quantity || 0),
      paid_total: Number(row.paid_total || 0),
      last_consumption: row.last_consumption || null,
    }));

    return Response.json({
      metrics: {
        totalPopsicles: Number((metricsRaw as any)?.total_popsicles || 0),
        pendingPopsicles: Number((metricsRaw as any)?.pending_popsicles || 0),
        totalPendingAmount: Number((metricsRaw as any)?.total_pending_amount || 0),
        totalPaidAmount: Number((metricsRaw as any)?.total_paid_amount || 0),
        activeUsersCount: userSummaries.filter((row: any) => row.active === 1).length,
      },
      users: formattedUsers,
    });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

// POST para quitar todos os débitos de um usuário específico ("Dar Baixa / Recebido")
export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{ user_id: number }>();
    if (!data.user_id) {
      return Response.json({ error: 'user_id é obrigatório' }, { status: 400 });
    }

    const result = await context.env.DB.prepare(`
      UPDATE consumptions 
      SET status = 'pago', paid_at = datetime('now', 'localtime')
      WHERE user_id = ? AND status = 'pendente'
    `).bind(data.user_id).run();

    return Response.json({ success: true, updated: result.meta.changes });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
