import test from 'node:test';
import assert from 'node:assert/strict';
import { run, key } from '../src/core/engine.js';
import { buildComparisonDiff, buildQueryTrace, describeOperation, explainStep } from '../src/core/inspector-model.js';

const db = {
  Personas: [
    { id: 1, nombre: 'Ana', ciudad: 'Chih' },
    { id: 2, nombre: 'Luis', ciudad: 'Juarez' },
    { id: 3, nombre: 'Eva', ciudad: 'Chih' },
  ],
  Pedidos: [
    { id: 1, prod: 'Libro' },
    { id: 1, prod: 'Lapiz' },
    { id: 2, prod: 'Libro' },
    { id: 4, prod: 'Regla' },
  ],
  Catalogo: [
    { prod: 'Libro' },
    { prod: 'Lapiz' },
  ],
};

test('explainStep covers all relational operators including extended joins, rename, product and division', () => {
  assert.match(explainStep(run('Personas', db)), /Tabla original: 3 filas disponibles/);
  assert.match(explainStep(run("σ ciudad = 'Chih' (Personas)", db)), /De 3 filas, 2 cumplen la condición\. Se retira 1\./);
  assert.match(explainStep(run('π ciudad (Personas)', db)), /Conserva 1 de 3 columnas y elimina 1 fila duplicada/);
  assert.match(explainStep(run('π id, nombre (Personas)', db)), /Conserva 2 de 3 columnas sin filas duplicadas/);
  assert.match(explainStep(run('ρ P (Personas)', db)), /Asigna el alias P a la relación y califica sus 3 columnas \(P\.columna\)/);
  assert.match(explainStep(run('ρ personaId←id (Personas)', db)), /Renombra columnas manteniendo las 3 filas/);
  assert.match(explainStep(run('(π id (Personas)) × (π prod (Catalogo))', db)), /Combina cada una de las 3 filas con las 2.*6 combinaciones/);
  assert.match(explainStep(run('Pedidos ÷ Catalogo', db)), /Busca valores relacionados con todas las 2 filas del divisor\. Coincide 1 valor/);
  assert.match(explainStep(run('Personas ⋈ Pedidos', db)), /Conecta 3 y 4 filas: 3 coincidencias/);
  assert.match(explainStep(run('Personas ⟕ Pedidos', db)), /Conserva todas las filas de la primera relación \(3\)/);
  assert.match(explainStep(run('Personas ⟖ Pedidos', db)), /Conserva todas las filas de la segunda relación \(4\)/);
  assert.match(explainStep(run('Personas ⟗ Pedidos', db)), /Conserva las coincidencias y también las filas sin pareja/);
  assert.match(explainStep(run('Personas ⋉ Pedidos', db)), /Conserva 2 filas de la primera relación con pareja en la segunda \(descarta 1\)/);
  assert.match(explainStep(run('Personas ⋊ Pedidos', db)), /Conserva 3 filas de la segunda relación con pareja en la primera \(descarta 1\)/);
  assert.match(explainStep(run('Personas ▷ Pedidos', db)), /Conserva 1 fila de la primera relación sin pareja en la segunda \(descarta 2\)/);
  assert.match(explainStep(run("Personas − (σ ciudad = 'Chih' (Personas))", db)), /Retira 2 filas de la primera relación\. Queda 1\./);
  assert.match(explainStep(run('Personas ∪ Personas', db)), /Reúne las filas y elimina duplicados\. Resultado: 3 filas/);
  assert.match(explainStep(run("Personas ∩ (σ ciudad = 'Chih' (Personas))", db)), /Conserva 2 filas presentes en ambas relaciones/);
});

test('buildComparisonDiff identifies extra and missing rows when columns match', () => {
  const actual = run("σ id >= 2 (Personas)", db);
  const expected = run("σ ciudad = 'Chih' (Personas)", db);
  const diff = buildComparisonDiff(actual, expected);

  assert.equal(diff.correct, false);
  assert.equal(diff.columnsMatch, true);
  assert.equal(diff.extraCount, 1);
  assert.equal(diff.missingCount, 1);
  assert.equal(diff.extraRowKeys.has(key({ id: 2, nombre: 'Luis', ciudad: 'Juarez' })), true);
  assert.equal(diff.missingRowKeys.has(key({ id: 1, nombre: 'Ana', ciudad: 'Chih' })), true);
});

test('buildComparisonDiff focuses on columns when schemas do not match', () => {
  const actual = run('π id, ciudad (Personas)', db);
  const expected = run('π id, nombre (Personas)', db);
  const diff = buildComparisonDiff(actual, expected);

  assert.equal(diff.correct, false);
  assert.equal(diff.columnsMatch, false);
  assert.deepEqual(diff.missingColumns, ['nombre']);
  assert.deepEqual(diff.extraColumns, ['ciudad']);
  assert.equal(diff.extraRowKeys.size, 0);
  assert.equal(diff.missingRowKeys.size, 0);
});

test('buildQueryTrace builds post-order steps with human-readable lineage and deltas', () => {
  const root = run("π nombre ((σ ciudad = 'Chih' (Personas)) ⋈ Pedidos)", db);
  const trace = buildQueryTrace(root);

  assert.equal(trace.steps.length, 5);

  const [s1, s2, s3, s4, s5] = trace.steps;
  assert.equal(s1.name, 'Tabla');
  assert.equal(s1.isLeaf, true);
  assert.equal(s1.inputSummary, 'Tabla de origen');
  assert.equal(s1.delta, '3 filas · 3 cols');
  assert.equal(s1.outputIndex, 1);

  assert.equal(s2.name, 'Selección');
  assert.deepEqual(s2.inputIndexes, [0]);
  assert.equal(s2.outputIndex, 3);
  assert.equal(s2.inputSummary, 'Desde paso 1 (Personas)');
  assert.equal(s2.delta, '3 → 2 filas');

  assert.equal(s3.name, 'Tabla');
  assert.equal(s3.node.label, 'Pedidos');
  assert.equal(s3.outputIndex, 3);

  assert.equal(s4.name, 'Join natural');
  assert.deepEqual(s4.inputIndexes, [1, 2]);
  assert.equal(s4.outputIndex, 4);
  assert.equal(s4.inputSummary, 'Combina paso 2 y paso 3 (Pedidos)');
  assert.equal(s4.delta, '2 y 4 → 2 filas');

  assert.equal(s5.name, 'Proyección');
  assert.equal(s5.isRoot, true);
  assert.deepEqual(s5.inputIndexes, [3]);
  assert.equal(s5.outputIndex, null);
  assert.equal(s5.inputSummary, 'Desde paso 4');
  assert.equal(s5.delta, '4 → 1 col · 2 → 1 fila');
});

test('buildQueryTrace flags empty steps and describes set, division, and rename operations', () => {
  const empty = buildQueryTrace(run("σ ciudad = 'Norte' (Personas)", db));
  assert.equal(empty.steps[1].isEmpty, true);
  assert.equal(empty.steps[1].delta, '3 → 0 filas');

  const diffTrace = buildQueryTrace(run("Personas − (σ ciudad = 'Chih' (Personas))", db));
  assert.equal(diffTrace.steps.at(-1).name, 'Diferencia');
  assert.equal(diffTrace.steps.at(-1).inputSummary, 'Paso 1 (Personas) menos paso 3');

  const divTrace = buildQueryTrace(run('Pedidos ÷ Catalogo', db));
  assert.equal(divTrace.steps.at(-1).name, 'División');
  assert.equal(divTrace.steps.at(-1).inputSummary, 'Paso 1 (Pedidos) entre paso 2 (Catalogo)');

  assert.equal(describeOperation(run('ρ P (Personas)', db)).name, 'Alias de tabla');
  assert.equal(describeOperation(run('ρ personaId←id (Personas)', db)).name, 'Renombrar columnas');
  assert.equal(describeOperation(run('Personas ▷ Pedidos', db)).name, 'Anti-join');
});
