import { DurableObject } from 'cloudflare:workers';

const MAX_CODE = 20000;              // 1作品の最大文字数
const KEEP_MS = 30 * 24 * 3600e3;    // 最後に送ってから30日で消す

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/works(?:\/(\d{4}))?$/);
    if (!m) return json({ error: 'not found' }, 404);
    const id = m[1];
    const store = env.STORE.get(env.STORE.idFromName('main'));

    if (request.method === 'GET' && id) {
      const r = await store.read(id, Number(url.searchParams.get('ver')) || 0);
      if (!r) return json({ error: 'not found' }, 404);
      return json(r);
    }
    if ((request.method === 'POST' && !id) || (request.method === 'PUT' && id)) {
      const body = await request.json().catch(() => null);
      if (typeof body?.code !== 'string' || body.code.length > MAX_CODE)
        return json({ error: 'bad code' }, 400);
      const r = id
        ? await store.update(id, String(body.key ?? ''), body.code)
        : await store.create(body.code);
      return json(r, r.error === 'not found' ? 404 : r.error === 'forbidden' ? 403 : r.error ? 503 : 200);
    }
    return json({ error: 'method not allowed' }, 405);
  },
};

// 作品の保存場所。番号は見るため、key は書きかえるためのもの
export class WorkStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY, key TEXT NOT NULL, code TEXT NOT NULL, ver INTEGER NOT NULL)`);
  }
  row(id) {
    return this.sql.exec('SELECT * FROM works WHERE id = ?', id).toArray()[0];
  }
  // ver は保存した時刻。見る側の ver と同じなら、コードは返さない
  read(id, ver) {
    const r = this.row(id);
    if (!r) return null;
    return r.ver === ver ? { ver } : { ver: r.ver, code: r.code };
  }
  create(code) {
    this.sql.exec('DELETE FROM works WHERE ver < ?', Date.now() - KEEP_MS);
    for (let i = 0; i < 200; i++) {
      const id = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
      if (this.row(id)) continue;
      const key = crypto.randomUUID();
      const ver = Date.now();
      this.sql.exec('INSERT INTO works VALUES (?, ?, ?, ?)', id, key, code, ver);
      return { id, key, ver };
    }
    return { error: 'full' };
  }
  update(id, key, code) {
    const r = this.row(id);
    if (!r) return { error: 'not found' };
    if (r.key !== key) return { error: 'forbidden' };
    const ver = Math.max(Date.now(), r.ver + 1);
    this.sql.exec('UPDATE works SET code = ?, ver = ? WHERE id = ?', code, ver, id);
    return { id, ver };
  }
}
