interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const { results } = await context.env.DB.prepare(
      'SELECT id, name, phone, pin, active, created_at FROM users WHERE active = 1 ORDER BY name COLLATE NOCASE ASC'
    ).all();
    return Response.json(results);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{ name: string; phone?: string; pin?: string }>();
    if (!data.name || !data.name.trim()) {
      return Response.json({ error: 'Nome é obrigatório' }, { status: 400 });
    }

    const name = data.name.trim();
    const phone = data.phone ? data.phone.trim() : null;
    const pin = data.pin ? data.pin.trim() : null;

    // Verificar se já existe
    const existing = await context.env.DB.prepare(
      'SELECT id, name, phone, pin, active FROM users WHERE LOWER(name) = LOWER(?)'
    ).bind(name).first();

    if (existing) {
      if ((existing as any).active === 0 || pin) {
        await context.env.DB.prepare(
          'UPDATE users SET active = 1, phone = COALESCE(?, phone), pin = COALESCE(?, pin) WHERE id = ?'
        ).bind(phone, pin, (existing as any).id).run();
        return Response.json({
          ...existing,
          active: 1,
          phone: phone || (existing as any).phone,
          pin: pin || (existing as any).pin,
        });
      }
      return Response.json(existing);
    }

    const result = await context.env.DB.prepare(
      'INSERT INTO users (name, phone, pin, active) VALUES (?, ?, ?, 1)'
    ).bind(name, phone, pin).run();

    return Response.json({
      id: result.meta.last_row_id,
      name,
      phone,
      pin,
      active: 1,
    }, { status: 201 });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<{ id: number; pin?: string; phone?: string }>();
    if (!data.id) {
      return Response.json({ error: 'id é obrigatório' }, { status: 400 });
    }

    await context.env.DB.prepare(
      'UPDATE users SET pin = COALESCE(?, pin), phone = COALESCE(?, phone) WHERE id = ?'
    ).bind(data.pin || null, data.phone || null, data.id).run();

    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return Response.json({ error: 'id é obrigatório' }, { status: 400 });
    }

    // Inativa o usuário para preservar auditoria e histórico de pagamentos passados
    await context.env.DB.prepare(
      'UPDATE users SET active = 0 WHERE id = ?'
    ).bind(id).run();

    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
