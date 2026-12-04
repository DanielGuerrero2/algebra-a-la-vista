import { key } from './engine.js';
import { compare } from './lab-model.js';

function plural(count, singular, pluralWord) {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

export function explainStep(node) {
  const input = node.children[0];
  const right = node.children[1];
  const label = node.label || '';
  if (!input) {
    return label === 'Nuevas filas'
      ? 'Relación construida con los nuevos valores.'
      : `Tabla original: ${plural(node.rows.length, 'fila disponible', 'filas disponibles')}.`;
  }
  if (label.startsWith('σ')) {
    const removed = input.rows.length - node.rows.length;
    return `De ${plural(input.rows.length, 'fila', 'filas')}, ${node.rows.length} ${node.rows.length === 1 ? 'cumple' : 'cumplen'} la condición. Se ${removed === 1 ? 'retira' : 'retiran'} ${removed}.`;
  }
  if (label.startsWith('π')) {
    const removed = input.rows.length - node.rows.length;
    return removed > 0
      ? `Conserva ${node.cols.length} de ${input.cols.length} columnas y elimina ${plural(removed, 'fila duplicada', 'filas duplicadas')}.`
      : `Conserva ${node.cols.length} de ${input.cols.length} columnas sin filas duplicadas.`;
  }
  if (label.startsWith('ρ')) {
    if (label.includes('←') || label.includes('->')) {
      return `Renombra columnas manteniendo las ${plural(node.rows.length, 'fila', 'filas')} y sus valores.`;
    }
    const alias = label.slice(1).trim();
    return `Asigna el alias ${alias} a la relación y califica sus ${plural(node.cols.length, 'columna', 'columnas')} (${alias}.columna).`;
  }
  if (label === '×') {
    return `Combina cada una de las ${plural(input.rows.length, 'fila', 'filas')} con las ${right.rows.length} de la segunda relación: ${plural(node.rows.length, 'combinación', 'combinaciones')}.`;
  }
  if (label.startsWith('÷')) {
    return `Busca valores relacionados con todas las ${plural(right.rows.length, 'fila', 'filas')} del divisor. ${node.rows.length === 1 ? 'Coincide 1 valor' : `Coinciden ${node.rows.length} valores`}.`;
  }
  if (label.startsWith('⟕') || label.startsWith('leftjoin')) {
    return `Conserva todas las filas de la primera relación (${input.rows.length}) y rellena con vacío donde no hay pareja. Resultado: ${plural(node.rows.length, 'fila', 'filas')}.`;
  }
  if (label.startsWith('⟖') || label.startsWith('rightjoin')) {
    return `Conserva todas las filas de la segunda relación (${right.rows.length}) y rellena con vacío donde no hay pareja. Resultado: ${plural(node.rows.length, 'fila', 'filas')}.`;
  }
  if (label.startsWith('⟗') || label.startsWith('fulljoin')) {
    return `Conserva las coincidencias y también las filas sin pareja de ambas relaciones. Resultado: ${plural(node.rows.length, 'fila', 'filas')}.`;
  }
  if (label.startsWith('⋉') || label.startsWith('semijoin')) {
    const discarded = input.rows.length - node.rows.length;
    return `Conserva ${plural(node.rows.length, 'fila', 'filas')} de la primera relación con pareja en la segunda (descarta ${discarded}).`;
  }
  if (label.startsWith('⋊') || label.startsWith('rightsemijoin')) {
    const discarded = right.rows.length - node.rows.length;
    return `Conserva ${plural(node.rows.length, 'fila', 'filas')} de la segunda relación con pareja en la primera (descarta ${discarded}).`;
  }
  if (label.startsWith('▷') || label.startsWith('antijoin')) {
    const discarded = input.rows.length - node.rows.length;
    return `Conserva ${plural(node.rows.length, 'fila', 'filas')} de la primera relación sin pareja en la segunda (descarta ${discarded}).`;
  }
  if (label.startsWith('⋈') || label.startsWith('join')) {
    if (label.includes('sin columnas comunes')) {
      return `No hay columnas comunes: combina ${input.rows.length} y ${right.rows.length} filas en ${plural(node.rows.length, 'combinación', 'combinaciones')}.`;
    }
    return `Conecta ${input.rows.length} y ${right.rows.length} filas: ${plural(node.rows.length, 'coincidencia', 'coincidencias')}. Las filas sin pareja quedan fuera.`;
  }
  if (label.startsWith('−')) {
    const removed = input.rows.length - node.rows.length;
    return `Retira ${plural(removed, 'fila', 'filas')} de la primera relación. ${node.rows.length === 1 ? 'Queda 1' : `Quedan ${node.rows.length}`}.`;
  }
  if (label.startsWith('∪')) {
    return `Reúne las filas y elimina duplicados. Resultado: ${plural(node.rows.length, 'fila', 'filas')}.`;
  }
  if (label.startsWith('∩')) {
    return `Conserva ${plural(node.rows.length, 'fila', 'filas')} presentes en ambas relaciones.`;
  }
  return 'Resultado de esta operación sobre sus relaciones de entrada.';
}

export function buildComparisonDiff(actual, expected) {
  if (!actual || !expected) return null;
  const result = compare(actual, expected);
  const columnsMatch = !result.missingColumns.length && !result.extraColumns.length;
  return {
    correct: result.correct,
    columnsMatch,
    missingColumns: result.missingColumns,
    extraColumns: result.extraColumns,
    missingColumnSet: new Set(result.missingColumns),
    extraColumnSet: new Set(result.extraColumns),
    missingRowKeys: columnsMatch ? new Set(result.missing.map(key)) : new Set(),
    extraRowKeys: columnsMatch ? new Set(result.extra.map(key)) : new Set(),
    missingCount: columnsMatch ? result.missing.length : 0,
    extraCount: columnsMatch ? result.extra.length : 0,
  };
}
