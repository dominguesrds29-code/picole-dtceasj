interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const { results } = await context.env.DB.prepare(
      'SELECT id, name, phone, active, created_at FROM users WHERE active = 1 ORDER BY name COLLATE NOCASE ASC'
    ).all();
    return Response.json(results);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{ name: string; phone?: string }>();
    if (!data.name || !data.name.trim()) {
      return Response.json({ error: 'Nome é obrigatório' }, { status: 400 });
    }

    const name = data.name.trim();
    const phone = data.phone ? data.phone.trim() : null;

    // Verificar se já existe
    const existing = await context.env.DB.prepare(
      'SELECT id, name, phone, active FROM users WHERE LOWER(name) = LOWER(?)'
    ).bind(name).first();

    if (existing) {
      if ((existing as any).active === 0) {
        // Reativar se estava inativo
        await context.env.DB.prepare('UPDATE users SET active = 1, phone = COALESCE(?, phone) WHERE id = ?')
          .bind(phone, (existing as any).id)
          .run();
        return Response.json({ ...existing, active: 1, phone: phone || (existing as any).phone });
      }
      return Response.json(existing);
    }

    const result = await context.env.DB.prepare(
      'INSERT INTO users (name, phone, active) VALUES (?, ?, 1)'
    ).bind(name, phone).run();

    return Response.json({
      id: result.meta.last_row_id,
      name,
      phone,
      active: 1,
    }, { status: 201 });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
