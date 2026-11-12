interface Env {
  DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const { results } = await context.env.DB.prepare('SELECT key, value FROM settings').all();
    const settings: Record<string, any> = {
      item_price: 2.0,
      pix_key: 'financeiro@empresa.com',
      pix_name: 'Responsavel Pelos Picoles',
      pix_city: 'SAO PAULO',
      admin_pin: '1234',
    };

    results.forEach((row: any) => {
      if (row.key === 'item_price') {
        settings.item_price = parseFloat(row.value) || 2.0;
      } else {
        settings[row.key] = row.value;
      }
    });

    return Response.json(settings);
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const data = await context.request.json<Record<string, any>>();
    const statements: D1PreparedStatement[] = [];

    for (const [key, val] of Object.entries(data)) {
      statements.push(
        context.env.DB.prepare(
          'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
        ).bind(key, String(val))
      );
    }

    if (statements.length > 0) {
      await context.env.DB.batch(statements);
    }

    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
};
