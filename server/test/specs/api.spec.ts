import request from 'supertest';

import { createTestApp, DEMO_PASSWORD, type TestApp, TODAY } from '../helpers';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.app.close());

describe('RBAC', () => {
  it('sin token → 401', async () => expect((await request(t.server).get('/api/actividades')).status).toBe(401));

  it('token manipulado → 401', async () => {
    const r = await request(t.server).get('/api/actividades').set('Authorization', 'Bearer abc.def');
    expect(r.status).toBe(401);
  });

  it('profesorado no puede crear centros', async () => {
    const r = await request(t.server)
      .post('/api/centros')
      .set(await t.as('marta@arafit.test'))
      .send({ codigoCentro: 'X', nombre: 'X' });
    expect(r.status).toBe(403);
  });

  it('administración técnica no ve datos de escolares', async () => {
    expect(
      (
        await request(t.server)
          .get('/api/escolares')
          .set(await t.as('admin@arafit.test'))
      ).status,
    ).toBe(403);
  });

  it('login desconocido → 401 y /salud es público', async () => {
    expect((await request(t.server).post('/api/auth/login').send({ correo: 'nadie@x.test', contrasena: 'x' })).status).toBe(401);
    expect((await request(t.server).get('/api/salud')).body.ok).toBe(true);
  });
});

describe('login con contraseña', () => {
  const login = (correo: string, contrasena?: string) => request(t.server).post('/api/auth/login').send({ correo, contrasena });

  it('sin contraseña → 400; contraseña incorrecta → 401 con el mismo mensaje que correo desconocido', async () => {
    expect((await login('jorge@arafit.test')).status).toBe(400);
    const wrong = await login('jorge@arafit.test', 'mala');
    const unknown = await login('nadie@arafit.test', 'mala');
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toBe(unknown.body.error);
  });

  it('correcta → token; el correo no distingue mayúsculas', async () => {
    const r = await login(' Jorge@ARAFIT.test ', DEMO_PASSWORD);
    expect(r.status).toBe(200);
    expect(r.body.token).toBeTruthy();
    expect(r.body.usuario).not.toHaveProperty('ContrasenaHash');
  });

  it('bloquea tras 5 fallos seguidos para el mismo correo', async () => {
    for (let i = 0; i < 5; i++) await login('elena@arafit.test', 'mala');
    expect((await login('elena@arafit.test', DEMO_PASSWORD)).status).toBe(429);
  });

  it('modo demo: lista perfiles y contraseña, sin hashes', async () => {
    const r = await request(t.server).get('/api/auth/demo-usuarios');
    expect(r.body.contrasena).toBe(DEMO_PASSWORD);
    expect(r.body.usuarios.length).toBeGreaterThan(0);
    expect(r.body.usuarios[0]).not.toHaveProperty('ContrasenaHash');
  });

  it('cambiar contraseña exige la actual y la nueva sirve para entrar', async () => {
    const h = await t.as('direccion2@arafit.test');
    const bad = await request(t.server).post('/api/auth/cambiar-contrasena').set(h).send({ actual: 'mala', nueva: 'nueva-segura-1' });
    expect(bad.status).toBe(400);
    const short = await request(t.server).post('/api/auth/cambiar-contrasena').set(h).send({ actual: DEMO_PASSWORD, nueva: 'corta' });
    expect(short.status).toBe(400);
    const ok = await request(t.server).post('/api/auth/cambiar-contrasena').set(h).send({ actual: DEMO_PASSWORD, nueva: 'nueva-segura-1' });
    expect(ok.status).toBe(200);
    expect((await login('direccion2@arafit.test', DEMO_PASSWORD)).status).toBe(401);
    expect((await login('direccion2@arafit.test', 'nueva-segura-1')).status).toBe(200);
  });

  it('alta de docente devuelve contraseña inicial válida y Dirección puede restablecerla', async () => {
    const h = await t.as('direccion1@arafit.test');
    const created = await request(t.server)
      .post('/api/docentes')
      .set(h)
      .send({ nif: '45678901G', nombre: 'Nuevo', apellido1: 'Docente', correo: 'nuevo.docente@arafit.test' });
    expect(created.status).toBe(201);
    expect((await login('nuevo.docente@arafit.test', created.body.contrasenaInicial)).status).toBe(200);

    const reset = await request(t.server).post(`/api/docentes/${created.body.idPA}/restablecer-contrasena`).set(h);
    expect(reset.status).toBe(200);
    expect((await login('nuevo.docente@arafit.test', created.body.contrasenaInicial)).status).toBe(401);
    expect((await login('nuevo.docente@arafit.test', reset.body.contrasena)).status).toBe(200);

    // Dirección de otro centro no puede restablecerla
    const other = await request(t.server)
      .post(`/api/docentes/${created.body.idPA}/restablecer-contrasena`)
      .set(await t.as('direccion2@arafit.test'));
    expect(other.status).toBe(404);
  });
});

describe('captura y sincronización (RF-04)', () => {
  let h: { Authorization: string };
  let bs: {
    grupos: { IdGr: number; Etiqueta: string }[];
    actividades: { IdA: number; Clave: string }[];
    escolares: { idI: number; idGr: number }[];
  };

  beforeAll(async () => {
    h = await t.as('marta@arafit.test');
    bs = (await request(t.server).get('/api/bootstrap').set(h)).body;
  });
  const grupoB = () => bs.grupos.find((g) => g.Etiqueta === 'B') as { IdGr: number };
  const salto = () => bs.actividades.find((a) => a.Clave === 'salto') as { IdA: number };
  const escolarB = () => bs.escolares.find((x) => x.idGr === grupoB().IdGr) as { idI: number };

  it('guarda, avisa fuera de rango sin borrar, y es idempotente', async () => {
    const item = { idCliente: 'c-1', idI: escolarB().idI, idA: salto().IdA, lectura: 5, fechaLectura: TODAY };
    const r1 = await request(t.server)
      .post('/api/registros/sync')
      .set(h)
      .send({ registros: [item] });
    expect(r1.body.resultados[0]).toMatchObject({ estado: 'creado', fueraDeRango: true });
    const r2 = await request(t.server)
      .post('/api/registros/sync')
      .set(h)
      .send({ registros: [item] });
    expect(r2.body.resultados[0].estado).toBe('duplicado');
  });

  it('conflicto: se conservan ambos intentos', async () => {
    const r = await request(t.server)
      .post('/api/registros/sync')
      .set(await t.as('jorge@arafit.test'))
      .send({ registros: [{ idCliente: 'c-2', idI: escolarB().idI, idA: salto().IdA, lectura: 150, fechaLectura: TODAY }] });
    expect(r.body.resultados[0].estado).toBe('conflicto');
  });
});

describe('escolares (RF-02)', () => {
  it('detecta duplicados por NIF y valida datos', async () => {
    const h = await t.as('direccion1@arafit.test');
    const grupo = (await request(t.server).get('/api/grupos').set(h)).body[0];
    const existente = (await request(t.server).get('/api/escolares').set(h)).body.find((e: { nif: string | null }) => e.nif);
    const base = { nombre: 'Nuevo', apellido1: 'Test', fechaNac: '2014-02-01', sexo: 'F', idGr: grupo.IdGr };
    const post = (body: object) => request(t.server).post('/api/escolares').set(h).send(body);

    const dup = await post({ ...base, nif: existente.nif });
    expect(dup.status).toBe(409);
    expect(dup.body).toHaveProperty('duplicadoDe');

    const bad = await post({ ...base, nif: 'mal' });
    expect(bad.status).toBe(400);
    expect(bad.body.errores).toHaveProperty('nif');

    expect((await post({ ...base, fechaNac: '2999-01-01' })).status).toBe(400);
  });
});

describe('informes y exportación', () => {
  it('la familia solo ve su escolar y obtiene PDF', async () => {
    const h = await t.as('familia@arafit.test');
    const hijos = (await request(t.server).get('/api/familia/escolares').set(h)).body;
    expect(hijos).toHaveLength(1);
    expect((await request(t.server).get(`/api/escolares/${hijos[0].idI}/informe`).set(h)).status).toBe(200);
    expect(
      (
        await request(t.server)
          .get(`/api/escolares/${hijos[0].idI + 1}/informe`)
          .set(h)
      ).status,
    ).toBe(403);
    const pdf = await request(t.server).get(`/api/escolares/${hijos[0].idI}/informe.pdf`).set(h);
    expect(pdf.headers['content-type']).toBe('application/pdf');
  });

  it('exportación sin NIF ni nombre', async () => {
    const r = await request(t.server)
      .get('/api/export?formato=json')
      .set('Connection', 'keep-alive')
      .set(await t.as('investigacion@arafit.test'));
    expect(r.status).toBe(200);
    expect(Object.keys(r.body[0])).not.toEqual(expect.arrayContaining(['nif']));
    expect(r.body[0]).not.toHaveProperty('nombre');
  }, 20_000);
});

describe('auditoría inalterable', () => {
  it('rechaza borrados', () => {
    expect(() => t.db.datos.exec('DELETE FROM EventoAuditoria')).toThrow(/inalterable/);
  });
});

describe('recuperar contraseña por correo', () => {
  const lastLink = () => t.mail.outbox.at(-1)?.text.match(/token=([\w-]+)/)?.[1];

  it('misma respuesta exista o no el correo; solo se envía si existe', async () => {
    const before = t.mail.outbox.length;
    const unknown = await request(t.server).post('/api/auth/olvide-contrasena').send({ correo: 'nadie@arafit.test' });
    expect(unknown.status).toBe(200);
    expect(t.mail.outbox.length).toBe(before);
    const known = await request(t.server).post('/api/auth/olvide-contrasena').send({ correo: 'jorge@arafit.test' });
    expect(known.body).toEqual(unknown.body);
    expect(t.mail.outbox.at(-1)?.to).toBe('jorge@arafit.test');
  });

  it('el enlace cambia la contraseña una sola vez', async () => {
    await request(t.server).post('/api/auth/olvide-contrasena').send({ correo: 'familia@arafit.test' });
    const token = lastLink();
    expect(token).toBeTruthy();
    const reset = () => request(t.server).post('/api/auth/restablecer-contrasena').send({ token, nueva: 'recuperada-123' });
    expect((await reset()).status).toBe(200);
    expect((await reset()).status).toBe(400);
    const login = await request(t.server).post('/api/auth/login').send({ correo: 'familia@arafit.test', contrasena: 'recuperada-123' });
    expect(login.status).toBe(200);
  });

  it('token inventado → 400', async () => {
    const r = await request(t.server)
      .post('/api/auth/restablecer-contrasena')
      .send({ token: 'x'.repeat(40), nueva: 'loquesea-123' });
    expect(r.status).toBe(400);
  });
});

describe('registro de familias con código', () => {
  it('crea la cuenta, abre sesión y ve solo a su escolar; el código no se reutiliza', async () => {
    const r = await request(t.server)
      .post('/api/familia/registro')
      .send({ codigo: 'nuevafam', nombre: 'Familia Prueba', correo: 'familia.nueva@arafit.test', contrasena: 'familia-nueva-1' });
    expect(r.status).toBe(201);
    expect(r.body.usuario.perfil).toBe('familia');
    const kids = await request(t.server).get('/api/familia/escolares').set('Authorization', `Bearer ${r.body.token}`);
    expect(kids.status).toBe(200);
    expect(kids.body).toHaveLength(1);

    const again = await request(t.server)
      .post('/api/familia/registro')
      .send({ codigo: 'NUEVAFAM', nombre: 'Otra', correo: 'otra@arafit.test', contrasena: 'familia-nueva-1' });
    expect(again.status).toBe(404);
  });

  it('correo ya usado → 409 y el código sigue libre', async () => {
    const h = await t.as('direccion1@arafit.test');
    const student = (await request(t.server).get('/api/escolares').set(h)).body[0];
    const { codigo } = (
      await request(t.server)
        .post(`/api/escolares/${student.idI ?? student.IdI}/codigo-familia`)
        .set(h)
    ).body;
    const dup = await request(t.server)
      .post('/api/familia/registro')
      .send({ codigo, nombre: 'Dup', correo: 'marta@arafit.test', contrasena: 'familia-nueva-1' });
    expect(dup.status).toBe(409);
    const ok = await request(t.server)
      .post('/api/familia/registro')
      .send({ codigo, nombre: 'Buena', correo: 'familia.buena@arafit.test', contrasena: 'familia-nueva-1' });
    expect(ok.status).toBe(201);
  });
});

describe('gestión de usuarios (Administración)', () => {
  it('solo admin; alta de Dirección exige centro y devuelve contraseña válida', async () => {
    expect(
      (
        await request(t.server)
          .get('/api/usuarios')
          .set(await t.as('direccion1@arafit.test'))
      ).status,
    ).toBe(403);
    const h = await t.as('admin@arafit.test');
    const list = await request(t.server).get('/api/usuarios').set(h);
    expect(list.body[0]).not.toHaveProperty('ContrasenaHash');

    const noCenter = await request(t.server)
      .post('/api/usuarios')
      .set(h)
      .send({ nombre: 'Dir', correo: 'dir.nueva@arafit.test', perfil: 'direccion' });
    expect(noCenter.status).toBe(400);
    const teacher = await request(t.server)
      .post('/api/usuarios')
      .set(h)
      .send({ nombre: 'X', correo: 'x@arafit.test', perfil: 'profesorado' });
    expect(teacher.status).toBe(400);

    const centro = (await request(t.server).get('/api/centros').set(h)).body[0];
    const created = await request(t.server)
      .post('/api/usuarios')
      .set(h)
      .send({ nombre: 'Dirección nueva', correo: 'dir.nueva@arafit.test', perfil: 'direccion', idC: centro.IdC });
    expect(created.status).toBe(201);
    const login = await request(t.server)
      .post('/api/auth/login')
      .send({ correo: 'dir.nueva@arafit.test', contrasena: created.body.contrasenaInicial });
    expect(login.status).toBe(200);
    expect(login.body.usuario.idC).toBe(centro.IdC);

    const reset = await request(t.server).post(`/api/usuarios/${created.body.idU}/restablecer-contrasena`).set(h);
    expect(reset.status).toBe(200);
    const baja = await request(t.server).post(`/api/usuarios/${created.body.idU}/baja`).set(h);
    expect(baja.status).toBe(200);
    const after = await request(t.server)
      .post('/api/auth/login')
      .send({ correo: 'dir.nueva@arafit.test', contrasena: reset.body.contrasena });
    expect(after.status).toBe(401);
  });

  it('admin no puede darse de baja a sí mismo', async () => {
    const h = await t.as('admin@arafit.test');
    const me = (await request(t.server).get('/api/me').set(h)).body;
    expect((await request(t.server).post(`/api/usuarios/${me.id}/baja`).set(h)).status).toBe(400);
  });
});

describe('validación de datos', () => {
  it('NIF con letra de control incorrecta → 400 en el campo nif', async () => {
    const r = await request(t.server)
      .post('/api/docentes')
      .set(await t.as('direccion1@arafit.test'))
      .send({ nif: '12345678A', nombre: 'Ana', apellido1: 'Pérez', correo: 'ana.nif@arafit.test' });
    expect(r.status).toBe(400);
    expect(r.body.errores).toHaveProperty('nif');
  });

  it('textos solo con espacios cuentan como vacíos y los correos se recortan', async () => {
    const h = await t.as('direccion1@arafit.test');
    const blank = await request(t.server)
      .post('/api/docentes')
      .set(h)
      .send({ nif: '12345678Z', nombre: '   ', apellido1: 'Pérez', correo: 'ana.blank@arafit.test' });
    expect(blank.status).toBe(400);
    expect(blank.body.errores).toHaveProperty('nombre');

    const ok = await request(t.server)
      .post('/api/docentes')
      .set(h)
      .send({ nif: '12345678Z', nombre: ' Ana ', apellido1: 'Pérez', correo: '  ana.trim@arafit.test ' });
    expect(ok.status).toBe(201);
    const login = await request(t.server)
      .post('/api/auth/login')
      .send({ correo: 'ana.trim@arafit.test', contrasena: ok.body.contrasenaInicial });
    expect(login.status).toBe(200);
  });

  it('código de centro de 8 dígitos', async () => {
    const r = await request(t.server)
      .post('/api/centros')
      .set(await t.as('admin@arafit.test'))
      .send({ codigoCentro: '123', nombre: 'Centro' });
    expect(r.status).toBe(400);
    expect(r.body.errores).toHaveProperty('codigoCentro');
  });

  it('rangos de prueba coherentes y clave única', async () => {
    const h = await t.as('admin@arafit.test');
    const post = (body: object) => request(t.server).post('/api/actividades').set(h).send(body);
    const base = { clave: 'prueba_rangos', nombre: 'Prueba rangos', unidad: 'cm' };

    const inverted = await post({ ...base, valorMin: 10, valorMax: 5 });
    expect(inverted.status).toBe(400);
    expect(inverted.body.errores).toHaveProperty('valorMax');

    const alertOut = await post({ ...base, valorMin: 0, valorMax: 100, alertaMin: -5, alertaMax: 50 });
    expect(alertOut.status).toBe(400);
    expect(alertOut.body.errores).toHaveProperty('alertaMin');

    expect((await post({ ...base, clave: 'Mal Clave' })).status).toBe(400);
    expect((await post({ ...base, valorMin: 0, valorMax: 100 })).status).toBe(201);
    const dup = await post({ ...base, valorMin: 0, valorMax: 100 });
    expect(dup.status).toBe(409);
    expect(dup.body.errores).toHaveProperty('clave');
  });

  it('proyecto: fechas válidas y fin no anterior al inicio', async () => {
    const h = await t.as('admin@arafit.test');
    const post = (body: object) => request(t.server).post('/api/proyectos').set(h).send(body);
    const bad = await post({ nombre: 'P', fechaInicio: '2026-09-01', fechaFin: '2026-01-01' });
    expect(bad.status).toBe(400);
    expect(bad.body.errores).toHaveProperty('fechaFin');
    expect((await post({ nombre: 'P', fechaInicio: '2026-02-30' })).status).toBe(400);
    expect((await post({ nombre: 'P', fechaInicio: '2026-01-01', fechaFin: '2026-06-30' })).status).toBe(201);
  });

  it('escolar: edad entre 5 y 18 años', async () => {
    const h = await t.as('direccion1@arafit.test');
    const grupo = (await request(t.server).get('/api/grupos').set(h)).body[0];
    const r = await request(t.server)
      .post('/api/escolares')
      .set(h)
      .send({ nombre: 'Bebé', apellido1: 'Test', fechaNac: `${TODAY.slice(0, 4)}-01-01`, sexo: 'M', idGr: grupo.IdGr });
    expect(r.status).toBe(400);
    expect(r.body.errores.fechaNac).toMatch(/edad/);
  });
});

describe('exportación CSV', () => {
  const get = async (query: string) =>
    request(t.server)
      .get(`/api/export?${query}`)
      .set('Connection', 'keep-alive')
      .set(await t.as('investigacion@arafit.test'))
      .buffer(true)
      .parse((res, cb) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          data += chunk;
        });
        res.on('end', () => cb(null, data));
      });

  it('CSV estándar: coma y punto decimal; el recuento no queda auditado como exportación', async () => {
    const audits = () =>
      (t.db.datos.prepare("SELECT COUNT(*) AS n FROM EventoAuditoria WHERE Accion = 'exportar'").get() as { n: number }).n;
    const before = audits();
    const count = await request(t.server)
      .get('/api/export?contar=1')
      .set(await t.as('investigacion@arafit.test'));
    expect(count.body.filas).toBeGreaterThan(0);
    expect(audits()).toBe(before);

    const r = await get('formato=csv');
    expect(r.status).toBe(200);
    expect(r.headers['content-disposition']).toContain('arafit-export.csv');
    const lines = (r.body as string).split('\r\n');
    expect(lines[0]).toBe('idI,sexo,edadExacta,codigoCentro,prueba,valor,fecha,z,percentil,versionReferencia');
    expect(lines).toHaveLength(count.body.filas + 1);
    expect(audits()).toBe(before + 1);
  }, 20_000);

  it('CSV para Excel: BOM, punto y coma y coma decimal', async () => {
    const r = await get('formato=excel');
    expect(r.status).toBe(200);
    expect(r.headers['content-disposition']).toContain('arafit-export-excel.csv');
    const text = r.body as string;
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const [header, first] = text.slice(1).split('\r\n');
    expect(header.split(';')).toHaveLength(10);
    expect(first.split(';')).toHaveLength(10);
    expect(text).toMatch(/;\d+,\d+;/);
    expect(text).not.toMatch(/;\d+\.\d+;/);
  }, 20_000);

  it('formato desconocido → 400', async () => {
    expect((await get('formato=xls')).status).toBe(400);
  });
});

describe('captura: motivos de rechazo', () => {
  const sync = async (correo: string, registros: object[]) =>
    (
      await request(t.server)
        .post('/api/registros/sync')
        .set(await t.as(correo))
        .send({ registros })
    ).body.resultados as { estado: string; error?: string }[];

  it('cada medición mala se rechaza con su motivo sin bloquear las demás', async () => {
    const h = await t.as('marta@arafit.test');
    const boot = (await request(t.server).get('/api/bootstrap').set(h)).body;
    const idI = boot.escolares[0].idI;
    const salto = boot.actividades.find((a: { Clave: string }) => a.Clave === 'salto').IdA;
    const imc = (await request(t.server).get('/api/actividades').set(h)).body.find((a: { Derivada: number }) => a.Derivada).IdA;
    const base = { idI, idA: salto, lectura: 150, fechaLectura: TODAY };
    const r = await sync('marta@arafit.test', [
      { ...base, idCliente: 'v-texto', lectura: 'abc' },
      { ...base, idCliente: 'v-futura', fechaLectura: '2999-01-01' },
      { ...base, idCliente: 'v-imposible', fechaLectura: '2026-02-30' },
      { ...base, idCliente: 'v-prueba', idA: 9999 },
      { ...base, idCliente: 'v-imc', idA: imc },
      { ...base, idCliente: 'v-nacer', fechaLectura: '2001-01-01' },
      { ...base, idCliente: 'v-obs', observacion: 'x'.repeat(501) },
      { ...base, idCliente: '' },
      { ...base, idCliente: 'v-ok', fechaLectura: '2026-11-02' },
    ]);
    expect(r.map((x) => x.estado)).toEqual([...Array(8).fill('rechazado'), 'creado']);
    expect(r[0].error).toMatch(/no numérico/);
    expect(r[1].error).toMatch(/futura/);
    expect(r[2].error).toMatch(/Fecha no válida/);
    expect(r[3].error).toMatch(/Prueba desconocida/);
    expect(r[4].error).toMatch(/se calcula sola/);
    expect(r[5].error).toMatch(/anterior al nacimiento/);
    expect(r[6].error).toMatch(/500/);
    expect(r[7].error).toMatch(/Identificador/);
  });

  it('un docente solo registra mediciones de sus grupos asignados', async () => {
    const hd = await t.as('direccion1@arafit.test');
    const grupo = (await request(t.server).get('/api/grupos').set(hd)).body.find((g: { Curso: string }) => g.Curso === '4.º Primaria');
    const escolar = (await request(t.server).get(`/api/escolares?grupo=${grupo.IdGr}`).set(hd)).body[0];
    const salto = (await request(t.server).get('/api/actividades').set(hd)).body.find((a: { Clave: string }) => a.Clave === 'salto').IdA;
    const r = await sync('jorge@arafit.test', [{ idCliente: 'v-jorge', idI: escolar.idI, idA: salto, lectura: 120, fechaLectura: TODAY }]);
    expect(r[0]).toMatchObject({ estado: 'rechazado', error: expect.stringMatching(/No tienes asignado/) });
  });

  it('consulta de mediciones: parámetros validados y errores en castellano', async () => {
    const h = await t.as('marta@arafit.test');
    const bad = await request(t.server).get('/api/registros?grupo=abc&actividad=1&fecha=2026-13-01').set(h);
    expect(bad.status).toBe(400);
    expect(bad.body.errores).toHaveProperty('grupo');
    expect(bad.body.errores).toHaveProperty('fecha');
    const notNumber = await request(t.server).put('/api/registros/abc').set(h).send({ lectura: 1 });
    expect(notNumber.status).toBe(400);
    expect(notNumber.body.error).toMatch(/Identificador no válido/);
  });
});

describe('errores genéricos en castellano', () => {
  it('JSON mal formado → 400 claro; ruta inexistente → 404 claro', async () => {
    const malformed = await request(t.server).post('/api/auth/login').set('Content-Type', 'application/json').send('{"correo": "x"');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toBe('Los datos enviados no son JSON válido');
    const missing = await request(t.server)
      .get('/api/no-existe')
      .set(await t.as('admin@arafit.test'));
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBe('Esa dirección de la API no existe');
  });
});

describe('importación CSV (Administración)', () => {
  const importCsv = async (csv: string, simular = false) =>
    request(t.server)
      .post('/api/export/import/csv')
      .set(await t.as('admin@arafit.test'))
      .set('Connection', 'keep-alive')
      .send({ csv, simular });

  it('acepta el CSV de Excel (BOM, ";" y coma decimal) e informa por línea real del fichero', async () => {
    const hd = await t.as('direccion1@arafit.test');
    const [a, b] = (await request(t.server).get('/api/escolares').set(hd)).body;
    const csv = [
      '﻿idI;prueba;valor;fecha;observacion',
      `${a.idI};salto;123,5;2026-10-05;"con ; dentro"`,
      '',
      `${a.idI};salto;130;2026-10-05;`,
      `${b.idI};inventada;10;2026-10-05;`,
      `${b.idI};salto;diez;2026-10-05;`,
      `${b.idI};imc;20;2026-10-05;`,
      `${b.idI};salto;140;2031-01-01;`,
    ].join('\r\n');

    const preview = await importCsv(csv, true);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ simulado: true, importados: 1 });
    expect(preview.body.rechazados.map((r: { linea: number }) => r.linea)).toEqual([4, 5, 6, 7, 8]);
    expect(preview.body.rechazados[0].error).toMatch(/Repetida: la línea 2/);

    const real = await importCsv(csv);
    expect(real.body).toMatchObject({ simulado: false, importados: 1 });
    const again = await importCsv(csv);
    expect(again.body.importados).toBe(0);
    expect(again.body.rechazados[0].error).toMatch(/Ya existe una medición/);
  });

  it('cabeceras que faltan → 400 explicando cuáles; fichero vacío → 400', async () => {
    const r = await importCsv('idI,prueba,valor\n1,salto,10');
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/Faltan columnas.*fecha/);
    expect((await importCsv('idI,prueba,valor,fecha')).status).toBe(400);
    expect((await importCsv('')).status).toBe(400);
  });

  it('admite ficheros de más de 100 KB', async () => {
    const line = '999999,salto,10,2026-10-05,' + 'x'.repeat(80);
    const csv = ['idI,prueba,valor,fecha,observacion', ...Array(2000).fill(line)].join('\n');
    expect(csv.length).toBeGreaterThan(150_000);
    const r = await importCsv(csv, true);
    expect(r.status).toBe(200);
    expect(r.body.rechazados).toHaveLength(2000);
  }, 20_000);
});

describe('referencias, asignaciones y filtros', () => {
  it('tabla de referencia: fila mal indicada con su número y versión repetida → 409', async () => {
    const h = await t.as('admin@arafit.test');
    const ok = { idA: 1, sexo: 'M', edad: 10, L: 1, M: 150, S: 0.1 };
    const bad = await request(t.server)
      .post('/api/referencias')
      .set(h)
      .send({ nombre: 'Prueba', version: 'v-test', valores: [ok, { ...ok, sexo: 'X' }] });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('Fila 2: El sexo debe ser M o F');
    const dupRow = await request(t.server)
      .post('/api/referencias')
      .set(h)
      .send({ nombre: 'Prueba', version: 'v-test', valores: [ok, ok] });
    expect(dupRow.status).toBe(400);
    expect(dupRow.body.error).toMatch(/Fila 2: repetida/);
    const created = await request(t.server)
      .post('/api/referencias')
      .set(h)
      .send({ nombre: 'Prueba', version: 'v-test', valores: [ok] });
    expect(created.status).toBe(201);
    const again = await request(t.server)
      .post('/api/referencias')
      .set(h)
      .send({ nombre: 'Prueba', version: 'v-test', valores: [ok] });
    expect(again.status).toBe(409);
  });

  it('listas con ids repetidos → 400 (no error interno)', async () => {
    const hd = await t.as('direccion1@arafit.test');
    const docente = (await request(t.server).get('/api/docentes').set(hd)).body[0];
    const grupo = (await request(t.server).get('/api/grupos').set(hd)).body[0];
    const r = await request(t.server)
      .post(`/api/docentes/${docente.IdPA ?? docente.idPA}/grupos`)
      .set(hd)
      .send({ grupos: [grupo.IdGr, grupo.IdGr] });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('Hay grupos repetidos');
  });

  it('exportación: curso y listas con formato válido', async () => {
    const h = await t.as('investigacion@arafit.test');
    const r = await request(t.server).get('/api/export?contar=1&curso=2026/27&centros=a,b').set(h);
    expect(r.status).toBe(400);
    expect(r.body.errores).toHaveProperty('curso');
    expect(r.body.errores).toHaveProperty('centros');
  });
});
