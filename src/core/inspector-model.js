import { key } from './engine.js';
import { compare } from './lab-model.js';

function plural(count, singular, pluralWord) {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

export function describeOperation(node) {
  const label = node?.label || '';
  if (!node?.children?.length) {
    return label === 'Nuevas filas'
      ? { kind: 'literal', name: 'Filas nuevas', symbol: '{ }' }
      : { kind: 'source', name: 'Tabla', symbol: '⊞' };
  }
  if (label.startsWith('σ')) return { kind: 'select', name: 'Selección', symbol: 'σ' };
  if (label.startsWith('π')) return { kind: 'project', name: 'Proyección', symbol: 'π' };
  if (label.startsWith('ρ')) {
    return {
      kind: 'rename',
      name: label.includes('←') || label.includes('->') ? 'Renombrar columnas' : 'Alias de tabla',
      symbol: 'ρ',
    };
  }
  if (label === '×') return { kind: 'cross', name: 'Producto cartesiano', symbol: '×' };
  if (label.startsWith('÷')) return { kind: 'divide', name: 'División', symbol: '÷' };
  if (label.startsWith('⟕') || label.startsWith('leftjoin')) return { kind: 'leftjoin', name: 'Left outer join', symbol: '⟕' };
  if (label.startsWith('⟖') || label.startsWith('rightjoin')) return { kind: 'rightjoin', name: 'Right outer join', symbol: '⟖' };
  if (label.startsWith('⟗') || label.startsWith('fulljoin')) return { kind: 'fulljoin', name: 'Full outer join', symbol: '⟗' };
  if (label.startsWith('⋉') || label.startsWith('semijoin')) return { kind: 'semijoin', name: 'Semijoin izquierdo', symbol: '⋉' };
  if (label.startsWith('⋊') || label.startsWith('rightsemijoin')) return { kind: 'rightsemijoin', name: 'Semijoin derecho', symbol: '⋊' };
  if (label.startsWith('▷') || label.startsWith('antijoin')) return { kind: 'antijoin', name: 'Anti-join', symbol: '▷' };
  if (label.startsWith('⋈') || label.startsWith('join')) {
    const isConditional = label.includes('=') || label.includes('<') || label.includes('>');
    return {
      kind: 'join',
      name: label.includes('sin columnas comunes') ? 'Join (producto)' : isConditional ? 'Join condicional' : 'Join natural',
      symbol: '⋈',
    };
  }
  if (label.startsWith('−')) return { kind: 'difference', name: 'Diferencia', symbol: '−' };
  if (label.startsWith('∪')) return { kind: 'union', name: 'Unión', symbol: '∪' };
  if (label.startsWith('∩')) return { kind: 'intersect', name: 'Intersección', symbol: '∩' };
  return { kind: 'operation', name: 'Operación', symbol: '∘' };
}

function buildInputSummary(node, kind, inputSteps) {
  if (!inputSteps.length) {
    return node.label === 'Nuevas filas' ? 'Relación escrita manualmente' : 'Tabla de origen';
  }
  if (inputSteps.length === 1) {
    const src = inputSteps[0];
    return src.isLeaf
      ? `Desde paso ${src.stepNumber} (${src.node.label})`
      : `Desde paso ${src.stepNumber}`;
  }
  const [left, right] = inputSteps;
  const leftRef = left.isLeaf ? `paso ${left.stepNumber} (${left.node.label})` : `paso ${left.stepNumber}`;
  const rightRef = right.isLeaf ? `paso ${right.stepNumber} (${right.node.label})` : `paso ${right.stepNumber}`;
  if (kind === 'difference') return `${leftRef[0].toUpperCase() + leftRef.slice(1)} menos ${rightRef}`;
  if (kind === 'divide') return `${leftRef[0].toUpperCase() + leftRef.slice(1)} entre ${rightRef}`;
  if (kind === 'union') return `Une ${leftRef} y ${rightRef}`;
  if (kind === 'intersect') return `Común entre ${leftRef} y ${rightRef}`;
  return `Combina ${leftRef} y ${rightRef}`;
}

function buildStepDelta(node, kind) {
  const rows = node.rows.length;
  const cols = node.cols.length;
  const rowText = plural(rows, 'fila', 'filas');
  if (!node.children.length) {
    return `${rowText} · ${plural(cols, 'col', 'cols')}`;
  }
  const left = node.children[0];
  const right = node.children[1];
  if (right) {
    return `${left.rows.length} y ${right.rows.length} → ${rowText}`;
  }
  if (kind === 'project') {
    const colChange = left.cols.length !== cols ? `${left.cols.length} → ${plural(cols, 'col', 'cols')}` : `${plural(cols, 'col', 'cols')}`;
    const rowChange = left.rows.length !== rows ? ` · ${left.rows.length} → ${rowText}` : '';
    return `${colChange}${rowChange}`;
  }
  if (kind === 'rename') {
    return `${rowText} · ${plural(cols, 'col', 'cols')}`;
  }
  return `${left.rows.length} → ${rowText}`;
}

export function buildQueryTrace(root) {
  const nodes = [];
  const indexes = new Map();
  const parentMap = new Map();
  const depthMap = new Map();

  function visit(current, depth, parent) {
    depthMap.set(current, depth);
    parentMap.set(current, parent);
    current.children.forEach(child => visit(child, depth + 1, current));
    indexes.set(current, nodes.length);
    nodes.push(current);
  }

  if (root) visit(root, 0, null);

  const steps = nodes.map((current, index) => {
    const op = describeOperation(current);
    const inputIndexes = current.children.map(child => indexes.get(child));
    const parent = parentMap.get(current);
    const outputIndex = parent ? indexes.get(parent) : null;
    return {
      index,
      stepNumber: index + 1,
      node: current,
      isRoot: current === root,
      isLeaf: current.children.length === 0,
      isEmpty: current.rows.length === 0,
      depth: depthMap.get(current) ?? 0,
      ...op,
      inputIndexes,
      outputIndex,
      inputSummary: '',
      delta: buildStepDelta(current, op.kind),
    };
  });

  steps.forEach(step => {
    step.inputSummary = buildInputSummary(
      step.node,
      step.kind,
      step.inputIndexes.map(i => steps[i]),
    );
  });

  return { nodes, indexes, steps };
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
