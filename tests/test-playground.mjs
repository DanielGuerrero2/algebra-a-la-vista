import test from 'node:test';
import assert from 'node:assert/strict';
import { IMPORT_TEMPLATES, parseImportFile, parseTableFile, parseTableGroup } from '../src/core/playground-import.js';
import { run } from '../src/core/engine.js';

test('importa CSV y JSON como relaciones consultables', () => {
  const csv = parseTableFile('Personas.csv', 'id,nombre\n1,Ana\n2,"Luis, Jr."\n');
  const json = parseTableFile('Ciudades.json', '[{"id":1,"ciudad":"Puebla"}]');
  assert.deepEqual(csv.rows, [{ id: 1, nombre: 'Ana' }, { id: 2, nombre: 'Luis, Jr.' }]);
  assert.deepEqual(run('π nombre (Personas)', { Personas: csv.rows }).rows, [{ nombre: 'Ana' }, { nombre: 'Luis, Jr.' }]);
  assert.equal(run('Personas ⋈ Ciudades', { Personas: csv.rows, Ciudades: json.rows }).rows[0].ciudad, 'Puebla');
});

test('CSV conserva comillas y saltos de línea entrecomillados', () => {
  const table = parseTableFile('Notas.csv', 'id,nota\r\n1,"Dijo ""hola""\ny siguió"\r\n');
  assert.deepEqual(table.rows, [{ id: 1, nota: 'Dijo "hola"\ny siguió' }]);
});

test('un archivo de grupo carga varias relaciones tipadas', () => {
  const group = parseTableGroup('Biblioteca.txt', `-- ejemplo
group: BIBLIOTECA
Libro = {
id:number, titulo:String, autor:number
1, 'Estructura de Datos', 10
2, Camino Critico, 20
}
Autor = {
autor:number, nombre:string
10, Ana
20, 'Luis, Jr.'
}`);
  assert.equal(group.title, 'BIBLIOTECA');
  assert.deepEqual(Object.keys(group.tables), ['Libro', 'Autor']);
  assert.equal(run('Libro ⋈ Autor', group.tables).rows.length, 2);
  assert.equal(group.tables.Autor[1].nombre, 'Luis, Jr.');
});

test('un grupo señala errores de esquema y fila', () => {
  assert.throws(() => parseTableGroup('B.txt', 'group: B\nA = {\nid:date\n1\n}'), /tipo/i);
  assert.throws(() => parseTableGroup('B.txt', 'group: B\nA = {\nid:number\ntexto\n}'), /A.*fila 1/i);
  assert.throws(() => parseTableGroup('B.txt', 'group: B\nA = {\nid:number\n1, 2\n}'), /A.*fila 1/i);
  assert.throws(() => parseTableGroup('B.txt', 'group: B\nA = {\nid:number\n1\n}\nA = {\nid:number\n2\n}'), /repetida/i);
});

test('rechaza formatos, esquemas y valores incompatibles', () => {
  assert.throws(() => parseTableFile('mal-nombre.csv', 'id\n1'), /nombre de tabla/);
  assert.throws(() => parseTableFile('Personas.txt', 'id\n1'), /CSV o JSON/);
  assert.throws(() => parseTableFile('Personas.csv', 'id,id\n1,2'), /repetida/);
  assert.throws(() => parseTableFile('Personas.csv', 'id,nombre\n1'), /columnas/);
  assert.throws(() => parseTableFile('Personas.csv', 'id\n'), /fila de datos/);
  assert.throws(() => parseTableFile('Personas.json', '[{"id":1},{"id":"2"}]'), /tipo/);
  assert.throws(() => parseTableFile('Personas.json', '[{"id":1},{"otro":2}]'), /columnas/);
  assert.throws(() => parseTableFile('Personas.json', '{"id":1}'), /arreglo/);
  assert.throws(() => parseTableFile('__proto__.csv', 'id\n1'), /nombre de tabla/);
  assert.throws(() => parseTableFile('Personas.csv', 'id,nombre\n1,"sin cerrar'), /comilla/);
});

test('importa JSON estándar multi-tabla y atajo de objeto de tablas', () => {
  const doc = parseImportFile('tienda-proyecto.json', JSON.stringify({
    version: 1,
    proyecto: 'Tienda',
    descripcion: 'Clientes y pedidos',
    tablas: {
      Clientes: [{ id: 1, nombre: 'Ana' }, { id: 2, nombre: 'Luis' }],
      Pedidos: [{ idPedido: 10, id: 1, total: 450 }],
    },
  }));
  assert.equal(doc.format, 'json-project');
  assert.equal(doc.title, 'Tienda');
  assert.equal(doc.description, 'Clientes y pedidos');
  assert.deepEqual(Object.keys(doc.tables), ['Clientes', 'Pedidos']);
  assert.equal(run('Clientes ⋈ Pedidos', doc.tables).rows[0].nombre, 'Ana');

  const direct = parseImportFile('mi-base.json', JSON.stringify({
    A: [{ id: 1, nombre: 'Uno' }],
    B: [{ id: 1, extra: 'Dos' }],
  }));
  assert.deepEqual(Object.keys(direct.tables), ['A', 'B']);
  assert.equal(run('A ⋈ B', direct.tables).rows[0].extra, 'Dos');
});

test('rechaza documentos JSON multi-tabla inválidos con mensajes claros', () => {
  assert.throws(() => parseImportFile('base.json', '{"version":2,"tablas":{"A":[{"id":1}]}}'), /version/i);
  assert.throws(() => parseImportFile('base.json', '{"tablas":{}}'), /no contiene tablas/i);
  assert.throws(() => parseImportFile('base.json', '{"tablas":{"mal-nombre":[{"id":1}]}}'), /Nombre de tabla inválido/i);
  assert.throws(() => parseImportFile('base.json', '{"tablas":{"A":[{"id":1},{"id":"2"}]}}'), /A:.*tipo/i);
});

test('TXT admite proyecto:, descripcion:, comentarios, tipos opcionales y comillas dobles', () => {
  const doc = parseImportFile('escuela.txt', `# comentario con numeral
// comentario con barras
proyecto: Escuela
descripcion: Alumnos y cursos

Alumno =
{
id, nombre, edad:numero
1, "Ana, Jr.", 20
2, 'Luis ''Lucho''', 22
}`);
  assert.equal(doc.title, 'Escuela');
  assert.equal(doc.description, 'Alumnos y cursos');
  assert.deepEqual(doc.tables.Alumno, [
    { id: 1, nombre: 'Ana, Jr.', edad: 20 },
    { id: 2, nombre: "Luis 'Lucho'", edad: 22 },
  ]);
});

test('CSV detecta punto y coma (Excel en español) e ignora líneas vacías finales', () => {
  const doc = parseImportFile('Ventas.csv', 'id;producto;precio\r\n1;Cuaderno;45\r\n2;"Lápiz; azul";12\r\n\r\n');
  assert.deepEqual(doc.tables.Ventas, [
    { id: 1, producto: 'Cuaderno', precio: 45 },
    { id: 2, producto: 'Lápiz; azul', precio: 12 },
  ]);
});

test('todas las plantillas descargables se importan sin errores', () => {
  assert.equal(IMPORT_TEMPLATES.length, 3);
  for (const template of IMPORT_TEMPLATES) {
    const parsed = parseImportFile(template.filename, template.content);
    const tableNames = Object.keys(parsed.tables);
    assert.ok(tableNames.length > 0, `La plantilla ${template.id} debe incluir al menos una tabla`);
    assert.ok(run(tableNames[0], parsed.tables).rows.length > 0);
  }
});
