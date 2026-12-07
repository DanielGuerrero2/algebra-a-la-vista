import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../src/core/engine.js';
import { getOperationHighlights, getStepHighlights } from '../src/core/guide-highlights.js';
import { build, compare } from '../src/core/lab-model.js';
import { GUIDE_EXAMPLES, GUIDE_OPERATIONS } from '../src/data/guide.js';

const datasets = JSON.parse(readFileSync(new URL('../src/data/datasets.json', import.meta.url)));

test('la primera consulta permite encontrar las tres casas de más de un millón desde el constructor', () => {
  const tables = datasets[0].relations;
  const [source, target] = GUIDE_EXAMPLES[0].steps;
  const filter = { op: 'select', filters: [{ column: 'precio', operator: '>', value: '1000000' }] };
  const result = run(build(source.expression, filter, tables), tables);
  const expected = run(target.expression, tables);
  assert.deepEqual(result.rows.map(row => row.numCasa), [1027, 1090, 2001]);
  assert.ok(compare(result, expected).correct);
  assert.equal(compare(run(source.expression, tables), expected).correct, false);
});
const expected = [
  [{ ciudad: 'Chih', precio: 1050000 }, { ciudad: 'Jimenez', precio: 1021000 }, { ciudad: 'Delicias', precio: 1500000 }],
  [{ descripcion: 'Boliler 30 g', precio: 3000 }, { descripcion: 'Calentador 20 g', precio: 2530 }],
  [{ titulo: 'Estructura de Datos', paginas: 568 }, { titulo: 'Inteligencia Artificial', paginas: 805 }],
  [{ placaVehiculo: 15554, modelo: 'Nova' }, { placaVehiculo: 16653, modelo: 'Spark' }, { placaVehiculo: 16654, modelo: 'Aveo' }],
  [{ nomMasc: 'Beky', raza: 'Labrador' }, { nomMasc: 'Dolly', raza: 'Esnauzer' }],
];

test('la guía muestra transformaciones reales y resultados correctos en las cinco bases', () => {
  const original = JSON.stringify(datasets);
  assert.equal(GUIDE_EXAMPLES.length, datasets.length);
  GUIDE_EXAMPLES.forEach((example, index) => {
    const [source, filtered, projected] = example.steps.map(step => run(step.expression, datasets[index].relations));
    assert.deepEqual(projected.rows, expected[index]);
    assert.deepEqual(filtered.cols, source.cols, 'Seleccionar conserva las columnas');
    assert.ok(filtered.rows.length < source.rows.length, 'El filtro ilustra la eliminación de filas');
    assert.ok(projected.cols.length < filtered.cols.length, 'Proyectar ilustra la eliminación de columnas');
    assert.equal(projected.rows.length, filtered.rows.length);
    assert.ok(filtered.rows.every(row => source.rows.some(input => JSON.stringify(input) === JSON.stringify(row))));
    assert.ok(run(example.join, datasets[index].relations).rows.length > 0);
  });
  assert.equal(JSON.stringify(datasets), original, 'La demostración conserva las bases originales');
});

test('cada base ofrece cinco ejemplos binarios válidos con resultados visibles', () => {
  assert.equal(GUIDE_OPERATIONS.length, datasets.length);
  GUIDE_OPERATIONS.forEach((operations, index) => {
    assert.deepEqual(operations.map(({ symbol }) => symbol), ['⋈', '∪', '−', '∩', '÷']);
    operations.forEach(({ symbol, expression, inputs, text }) => {
      assert.ok(text);
      assert.equal(inputs.length, 2);
      const [left, right] = inputs.map(input => run(input, datasets[index].relations));
      const result = run(expression, datasets[index].relations);
      assert.ok(left.rows.length > 0 && right.rows.length > 0, `${index} ${symbol}: entradas visibles`);
      assert.ok(result.rows.length > 0, `${index} ${symbol}: resultado visible`);
      if (['∪', '−', '∩'].includes(symbol)) {
        assert.deepEqual(left.cols, right.cols, `${index} ${symbol}: esquemas compatibles`);
        assert.deepEqual(left.types, right.types, `${index} ${symbol}: tipos compatibles`);
      }
      if (symbol === '÷') assert.ok(right.rows.length > 1, `${index}: el divisor muestra el sentido de «todos»`);
    });
  });
});

test('los resaltados didácticos de pasos identifican filas descartadas, columnas evaluadas y columnas eliminadas', () => {
  GUIDE_EXAMPLES.forEach((example, index) => {
    const [source, filtered, projected] = example.steps.map(step => run(step.expression, datasets[index].relations));
    assert.equal(getStepHighlights(0, source, source, example.steps[0].expression), null);

    const selectHighlights = getStepHighlights(1, source, filtered, example.steps[1].expression);
    assert.ok(selectHighlights.conditionColumns.length >= 1, `${index}: detecta columna de condición`);
    const keptRows = source.rows.filter(row => selectHighlights.rowStatus(row).tone === 'kept');
    const removedRows = source.rows.filter(row => selectHighlights.rowStatus(row).tone === 'removed');
    assert.equal(keptRows.length, filtered.rows.length);
    assert.equal(removedRows.length, source.rows.length - filtered.rows.length);

    const projectHighlights = getStepHighlights(2, filtered, projected, example.steps[2].expression);
    assert.deepEqual(projectHighlights.keptColumns, projected.cols);
    assert.equal(projectHighlights.removedColumns.length, filtered.cols.length - projected.cols.length);
    projected.cols.forEach(col => assert.equal(projectHighlights.columnHighlights[col].tone, 'kept'));
    projectHighlights.removedColumns.forEach(col => assert.equal(projectHighlights.columnHighlights[col].tone, 'removed'));
  });
});

test('los resaltados didácticos de operaciones binarias clasifican enlaces, conjuntos y división en todas las bases', () => {
  GUIDE_OPERATIONS.forEach((operations, index) => {
    operations.forEach(({ symbol, expression, inputs }) => {
      const [left, right] = inputs.map(input => run(input, datasets[index].relations));
      const result = run(expression, datasets[index].relations);
      const highlights = getOperationHighlights(symbol, left, right, result);
      assert.ok(highlights && highlights.legend.length >= 2, `${index} ${symbol}: devuelve leyenda`);

      if (symbol === '⋈') {
        assert.ok(highlights.focusValues.length > 0, `${index} ⋈: ofrece valores de enlace para rastrear`);
        const focused = getOperationHighlights(symbol, left, right, result, highlights.focusValues[0].key);
        assert.ok(result.rows.some(row => focused.result.rowStatus(row).tone === 'focus'));
      }
      if (symbol === '−') {
        const keptInLeft = left.rows.filter(row => highlights.left.rowStatus(row).tone === 'kept');
        assert.equal(keptInLeft.length, result.rows.length, `${index} −: filas conservadas coinciden con el resultado`);
      }
      if (symbol === '∩') {
        const sharedInLeft = left.rows.filter(row => highlights.left.rowStatus(row).tone === 'kept');
        assert.equal(sharedInLeft.length, result.rows.length, `${index} ∩: filas en ambas coinciden con el resultado`);
      }
      if (symbol === '÷') {
        assert.ok(highlights.focusValues.some(item => item.matched), `${index} ÷: al menos un candidato cumple todos`);
        const winner = highlights.focusValues.find(item => item.matched);
        const focusedWinner = getOperationHighlights(symbol, left, right, result, winner.key);
        assert.ok(right.rows.every(row => focusedWinner.right.rowStatus(row).tone === 'focus'), `${index} ÷: el ganador cubre todos los requisitos`);
      }
    });
  });
});
