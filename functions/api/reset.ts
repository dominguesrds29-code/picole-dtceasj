interface Env {
  DB: D1Database;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const body = await context.request.json<{ admin_pin?: string }>().catch(() => ({} as { admin_pin?: string }));

    const pinRow = await context.env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'admin_pin'"
    ).first<{ value: string }>();
    const expectedPin = pinRow?.value || '1234';

    if (!body.admin_pin || String(body.admin_pin) !== String(expectedPin)) {
      return Response.json({ error: 'PIN de administrador inválido.' }, { status: 403 });
    }

    await context.env.DB.batch([
      context.env.DB.prepare('DELETE FROM consumptions'),
      context.env.DB.prepare('DELETE FROM stock_entries'),
      context.env.DB.prepare('DELETE FROM users'),
    ]);

    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: err.message || 'Erro ao limpar base de dados.' }, { status: 500 });
  }
};
