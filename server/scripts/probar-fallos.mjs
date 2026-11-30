const BASE = process.env.API_URL || 'http://localhost:4000';

function ok(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
  console.log(`OK · ${mensaje}`);
}

async function llamar(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

let token = null;

async function main() {
  let base = await llamar('/health');
  ok(base.data?.tidb === true && base.data?.mongodb === true, 'línea base: ambas bases activas');

  const login = await llamar('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex@evo.app', password: 'Demo1234!' },
  });
  ok(login.status === 200 && login.data?.token, 'login de Alex correcto');
  token = login.data.token;

  const estado = await llamar('/api/demo/fallas/estado', { token });
  ok(estado.data?.habilitado === true, 'panel de caídas controladas habilitado');

  const compraBase = await llamar('/api/compras', {
    method: 'POST',
    body: { plan: 'premium' },
    token,
  });
  ok(compraBase.status === 201, 'compra base funciona con TiDB');

  const respaldoBase = await llamar('/api/respaldo', { token });
  ok(
    respaldoBase.status === 200 &&
      respaldoBase.data?.origenes?.tidb === true &&
      respaldoBase.data?.origenes?.mongodb === true,
    'respaldo base incluye TiDB y MongoDB',
  );

  await llamar('/api/demo/fallas', {
    method: 'POST',
    body: { base: 'tidb', accion: 'caer' },
    token,
  });
  base = await llamar('/health');
  ok(base.data?.tidb === false, 'TiDB caído: /health marca tidb:false');

  const loginTiDB = await llamar('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex@evo.app', password: 'Demo1234!' },
  });
  ok(
    loginTiDB.status === 503 && loginTiDB.data?.base === 'tidb',
    'TiDB caído: login responde 503 con base tidb',
  );

  const compraTiDB = await llamar('/api/compras', {
    method: 'POST',
    body: { plan: 'premium' },
    token,
  });
  ok(
    compraTiDB.status === 503 &&
      compraTiDB.data?.code === 'TRANSACCION_NO_COMPLETADA' &&
      compraTiDB.data?.base === 'tidb',
    'TiDB caído: compra no se completa y no cobra',
  );

  await llamar('/api/demo/fallas', {
    method: 'POST',
    body: { base: 'tidb', accion: 'recuperar' },
    token,
  });
  base = await llamar('/health');
  ok(base.data?.tidb === true, 'TiDB recuperado: /health marca tidb:true');

  await llamar('/api/demo/fallas', {
    method: 'POST',
    body: { base: 'mongodb', accion: 'caer' },
    token,
  });
  base = await llamar('/health');
  ok(base.data?.mongodb === false, 'MongoDB caído: /health marca mongodb:false');

  const loginMongo = await llamar('/api/auth/login', {
    method: 'POST',
    body: { email: 'alex@evo.app', password: 'Demo1234!' },
  });
  ok(
    loginMongo.status === 200 && loginMongo.data?.degradado === true,
    'MongoDB caído: login sigue funcionando con degradado:true',
  );

  const compraMongo = await llamar('/api/compras', {
    method: 'POST',
    body: { plan: 'premium' },
    token,
  });
  ok(
    compraMongo.status === 201 && compraMongo.data?.degradado === true,
    'MongoDB caído: compra sigue funcionando con degradado:true',
  );

  const tecnicaMongo = await llamar('/api/tecnica', { token });
  ok(
    tecnicaMongo.status === 200 &&
      tecnicaMongo.data?.degradado === true &&
      tecnicaMongo.data?.historial_disponible === false,
    'MongoDB caído: historial de técnica no disponible sin romper la app',
  );

  const respaldoMongo = await llamar('/api/respaldo', { token });
  ok(
    respaldoMongo.status === 200 &&
      respaldoMongo.data?.degradado === true &&
      respaldoMongo.data?.historial_disponible === false &&
      respaldoMongo.data?.origenes?.tidb === true,
    'MongoDB caído: respaldo parcial de TiDB descargable',
  );

  await llamar('/api/demo/fallas', {
    method: 'POST',
    body: { base: 'todas', accion: 'recuperar' },
    token,
  });
  base = await llamar('/health');
  ok(base.data?.tidb === true && base.data?.mongodb === true, 'ambas bases recuperadas');

  const respaldoFinal = await llamar('/api/respaldo', { token });
  ok(
    respaldoFinal.status === 200 &&
      respaldoFinal.data?.historial_disponible === true &&
      Array.isArray(respaldoFinal.data?.mongodb?.workout_logs),
    'respaldo final incluye historial de MongoDB',
  );
}

try {
  await main();
  console.log('Pruebas de tolerancia a fallos: OK');
} catch (err) {
  console.error('Pruebas de tolerancia a fallos: FALLÓ');
  console.error(err.message);
  process.exitCode = 1;
} finally {
  if (token) {
    await llamar('/api/demo/fallas', {
      method: 'POST',
      body: { base: 'todas', accion: 'recuperar' },
      token,
    }).catch(() => {});
  }
}
