export function rowKey(row, cols) {
  return JSON.stringify(cols.map(column => row[column]));
}

export function extractConditionColumns(expression, cols) {
  const match = expression.match(/^σ\s+([\s\S]*?)\s*\(/);
  if (!match) return [];
  const condition = match[1].replace(/'[^']*'/g, ' ');
  return cols.filter(column => {
    const escaped = column.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'u').test(condition);
  });
}

export function getStepHighlights(stepIndex, previous, result, expression) {
  if (stepIndex === 1) {
    const conditionColumns = extractConditionColumns(expression, previous.cols);
    const keptKeys = new Set(result.rows.map(row => rowKey(row, previous.cols)));
    const columnHighlights = Object.fromEntries(
      conditionColumns.map(column => [column, { tone: 'focus', badge: 'Condición' }])
    );
    const keptCount = result.rows.length;
    const removedCount = previous.rows.length - keptCount;
    return {
      mode: 'select',
      tableRelation: previous,
      conditionColumns,
      columnHighlights,
      statusHeader: 'Filtro',
      rowStatus: row => (
        keptKeys.has(rowKey(row, previous.cols))
          ? { tone: 'kept', label: 'Cumple', icon: '✓' }
          : { tone: 'removed', label: 'Descartada', icon: '✕' }
      ),
      legend: [
        { tone: 'kept', label: `Cumple (${keptCount})` },
        { tone: 'removed', label: `Descartada (${removedCount})` },
        ...(conditionColumns.length > 0
          ? [{ tone: 'focus', label: `${conditionColumns.length === 1 ? 'Columna evaluada' : 'Columnas evaluadas'}: ${conditionColumns.join(', ')}` }]
          : []),
      ],
    };
  }

  if (stepIndex === 2) {
    const keptSet = new Set(result.cols);
    const removedColumns = previous.cols.filter(column => !keptSet.has(column));
    const columnHighlights = Object.fromEntries(
      previous.cols.map(column => [
        column,
        keptSet.has(column)
          ? { tone: 'kept', badge: null }
          : { tone: 'removed', badge: 'Eliminada' },
      ])
    );
    return {
      mode: 'project',
      tableRelation: previous,
      keptColumns: result.cols,
      removedColumns,
      columnHighlights,
      statusHeader: null,
      rowStatus: null,
      legend: [
        { tone: 'kept', label: `Conservadas (${result.cols.length})` },
        { tone: 'removed', label: `Eliminadas (${removedColumns.length})` },
      ],
    };
  }

  return null;
}

function formatTupleValue(row, cols) {
  return cols.map(column => String(row[column])).join(' · ');
}

export function getOperationHighlights(symbol, left, right, result, activeKey = null) {
  if (symbol === '⋈') {
    const joinColumns = left.cols.filter(column => right.cols.includes(column));
    const leftKeySet = new Set(left.rows.map(row => rowKey(row, joinColumns)));
    const rightKeySet = new Set(right.rows.map(row => rowKey(row, joinColumns)));
    const matchedKeySet = new Set([...leftKeySet].filter(key => rightKeySet.has(key)));
    const columnHighlights = Object.fromEntries(
      joinColumns.map(column => [column, { tone: 'focus', badge: 'Enlace' }])
    );

    const seenValues = new Set();
    const focusValues = [];
    for (const row of result.rows) {
      const key = rowKey(row, joinColumns);
      if (!seenValues.has(key)) {
        seenValues.add(key);
        focusValues.push({ key, label: formatTupleValue(row, joinColumns), matched: true });
      }
    }

    const makeJoinRowStatus = (otherKeySet, isResult = false) => row => {
      const key = rowKey(row, joinColumns);
      const isFocused = activeKey !== null && key === activeKey;
      const isDimmedByFocus = activeKey !== null && key !== activeKey;
      if (isFocused) {
        return { tone: 'focus', label: isResult ? 'Enlazada' : 'Seleccionada', icon: '●' };
      }
      if (isDimmedByFocus) {
        return { tone: 'muted', label: isResult ? 'Otro enlace' : (otherKeySet.has(key) ? 'Con pareja' : 'Sin pareja') };
      }
      if (isResult) {
        return { tone: 'kept', label: 'Enlazada', icon: '⋈' };
      }
      return otherKeySet.has(key)
        ? { tone: 'kept', label: 'Con pareja', icon: '✓' }
        : { tone: 'removed', label: 'Sin pareja', icon: '✕' };
    };

    return {
      focusLabel: joinColumns.length ? `Rastrear ${joinColumns.join(', ')}` : null,
      focusValues,
      getRowKey: row => rowKey(row, joinColumns),
      left: { columnHighlights, statusHeader: 'Enlace', rowStatus: makeJoinRowStatus(rightKeySet) },
      right: { columnHighlights, statusHeader: 'Enlace', rowStatus: makeJoinRowStatus(leftKeySet) },
      result: { columnHighlights, statusHeader: 'Origen', rowStatus: makeJoinRowStatus(matchedKeySet, true) },
      legend: [
        ...(joinColumns.length ? [{ tone: 'focus', label: `Columna de enlace: ${joinColumns.join(', ')}` }] : []),
        { tone: 'kept', label: 'Con pareja en ambas tablas' },
        { tone: 'removed', label: 'Sin pareja (no entra al resultado)' },
      ],
    };
  }

  if (symbol === '∪') {
    const cols = result.cols;
    const leftKeys = new Set(left.rows.map(row => rowKey(row, cols)));
    const rightKeys = new Set(right.rows.map(row => rowKey(row, cols)));
    const bothCount = [...leftKeys].filter(key => rightKeys.has(key)).length;

    return {
      focusLabel: null,
      focusValues: [],
      left: {
        columnHighlights: null,
        statusHeader: 'Aporte',
        rowStatus: row => (
          rightKeys.has(rowKey(row, cols))
            ? { tone: 'focus', label: 'En ambas', icon: '★' }
            : { tone: 'kept', label: 'Entrada 1', icon: '1' }
        ),
      },
      right: {
        columnHighlights: null,
        statusHeader: 'Aporte',
        rowStatus: row => (
          leftKeys.has(rowKey(row, cols))
            ? { tone: 'focus', label: 'Repetida', icon: '★' }
            : { tone: 'accent', label: 'Entrada 2', icon: '2' }
        ),
      },
      result: {
        columnHighlights: null,
        statusHeader: 'Origen',
        rowStatus: row => {
          const key = rowKey(row, cols);
          const inLeft = leftKeys.has(key);
          const inRight = rightKeys.has(key);
          if (inLeft && inRight) return { tone: 'focus', label: 'Ambas (1 vez)', icon: '★' };
          return inLeft
            ? { tone: 'kept', label: 'Entrada 1', icon: '1' }
            : { tone: 'accent', label: 'Entrada 2', icon: '2' };
        },
      },
      legend: [
        { tone: 'kept', label: `Desde Entrada 1 (${left.rows.length})` },
        { tone: 'accent', label: `Desde Entrada 2 (${right.rows.length})` },
        ...(bothCount > 0 ? [{ tone: 'focus', label: `En ambas, sin duplicar (${bothCount})` }] : []),
      ],
    };
  }

  if (symbol === '−') {
    const cols = left.cols;
    const leftKeys = new Set(left.rows.map(row => rowKey(row, cols)));
    const rightKeys = new Set(right.rows.map(row => rowKey(row, cols)));
    const removedCount = left.rows.filter(row => rightKeys.has(rowKey(row, cols))).length;

    return {
      focusLabel: null,
      focusValues: [],
      left: {
        columnHighlights: null,
        statusHeader: 'Efecto',
        rowStatus: row => (
          rightKeys.has(rowKey(row, cols))
            ? { tone: 'removed', label: 'Retirada', icon: '−' }
            : { tone: 'kept', label: 'Conservada', icon: '✓' }
        ),
      },
      right: {
        columnHighlights: null,
        statusHeader: 'Efecto',
        rowStatus: row => (
          leftKeys.has(rowKey(row, cols))
            ? { tone: 'accent', label: 'Se resta', icon: '−' }
            : { tone: 'muted', label: 'No estaba' }
        ),
      },
      result: {
        columnHighlights: null,
        statusHeader: 'Efecto',
        rowStatus: () => ({ tone: 'kept', label: 'Conservada', icon: '✓' }),
      },
      legend: [
        { tone: 'kept', label: `Conservada (${result.rows.length})` },
        { tone: 'removed', label: `Retirada por Entrada 2 (${removedCount})` },
      ],
    };
  }

  if (symbol === '∩') {
    const cols = result.cols;
    const leftKeys = new Set(left.rows.map(row => rowKey(row, cols)));
    const rightKeys = new Set(right.rows.map(row => rowKey(row, cols)));

    return {
      focusLabel: null,
      focusValues: [],
      left: {
        columnHighlights: null,
        statusHeader: 'Coincidencia',
        rowStatus: row => (
          rightKeys.has(rowKey(row, cols))
            ? { tone: 'kept', label: 'En ambas', icon: '✓' }
            : { tone: 'removed', label: 'Solo en E1', icon: '✕' }
        ),
      },
      right: {
        columnHighlights: null,
        statusHeader: 'Coincidencia',
        rowStatus: row => (
          leftKeys.has(rowKey(row, cols))
            ? { tone: 'kept', label: 'En ambas', icon: '✓' }
            : { tone: 'removed', label: 'Solo en E2', icon: '✕' }
        ),
      },
      result: {
        columnHighlights: null,
        statusHeader: 'Coincidencia',
        rowStatus: () => ({ tone: 'kept', label: 'En ambas', icon: '✓' }),
      },
      legend: [
        { tone: 'kept', label: `Presente en ambas (${result.rows.length})` },
        { tone: 'removed', label: 'Presente solo en una tabla' },
      ],
    };
  }

  if (symbol === '÷') {
    const reqCols = right.cols;
    const candCols = left.cols.filter(column => !reqCols.includes(column));
    const winnerKeys = new Set(result.rows.map(row => rowKey(row, candCols)));
    const reqKeys = new Set(right.rows.map(row => rowKey(row, reqCols)));

    const seenCandidates = new Set();
    const focusValues = [];
    for (const row of left.rows) {
      const key = rowKey(row, candCols);
      if (!seenCandidates.has(key)) {
        seenCandidates.add(key);
        focusValues.push({
          key,
          label: formatTupleValue(row, candCols),
          matched: winnerKeys.has(key),
        });
      }
    }

    const activeReqKeys = activeKey === null
      ? null
      : new Set(
        left.rows
          .filter(row => rowKey(row, candCols) === activeKey)
          .map(row => rowKey(row, reqCols))
      );

    const leftColumnHighlights = {
      ...Object.fromEntries(candCols.map(column => [column, { tone: 'kept', badge: 'Candidato' }])),
      ...Object.fromEntries(reqCols.map(column => [column, { tone: 'focus', badge: 'Requisito' }])),
    };
    const rightColumnHighlights = Object.fromEntries(
      reqCols.map(column => [column, { tone: 'focus', badge: 'Requisito' }])
    );
    const resultColumnHighlights = Object.fromEntries(
      candCols.map(column => [column, { tone: 'kept', badge: 'Cumple todos' }])
    );

    return {
      focusLabel: candCols.length ? `Comprobar ${candCols.join(', ')}` : null,
      focusValues,
      getRowKey: row => (candCols.every(column => column in row) ? rowKey(row, candCols) : null),
      left: {
        columnHighlights: leftColumnHighlights,
        statusHeader: 'Requisito',
        rowStatus: row => {
          const cKey = rowKey(row, candCols);
          const rKey = rowKey(row, reqCols);
          const isWinner = winnerKeys.has(cKey);
          const isReq = reqKeys.has(rKey);
          if (activeKey !== null) {
            if (cKey === activeKey) {
              return isReq
                ? { tone: 'focus', label: 'Aporta requisito', icon: '✓' }
                : { tone: 'muted', label: 'Extra (no pedido)' };
            }
            return { tone: 'muted', label: isWinner ? 'Cumple todos' : 'Parcial' };
          }
          if (isWinner && isReq) return { tone: 'kept', label: 'Cumple todos', icon: '✓' };
          if (isWinner) return { tone: 'kept', label: 'Cumple todos', icon: '✓' };
          return { tone: 'removed', label: 'Parcial', icon: '·' };
        },
      },
      right: {
        columnHighlights: rightColumnHighlights,
        statusHeader: 'Condición',
        rowStatus: row => {
          const rKey = rowKey(row, reqCols);
          if (activeReqKeys !== null) {
            return activeReqKeys.has(rKey)
              ? { tone: 'focus', label: 'Cubierto', icon: '✓' }
              : { tone: 'removed', label: 'Le falta', icon: '✕' };
          }
          return { tone: 'accent', label: 'Obligatorio', icon: '•' };
        },
      },
      result: {
        columnHighlights: resultColumnHighlights,
        statusHeader: 'Resultado',
        rowStatus: row => {
          const cKey = rowKey(row, candCols);
          if (activeKey !== null && cKey === activeKey) {
            return { tone: 'focus', label: `${right.rows.length}/${right.rows.length} requisitos`, icon: '★' };
          }
          return { tone: 'kept', label: `${right.rows.length}/${right.rows.length} requisitos`, icon: '✓' };
        },
      },
      legend: [
        { tone: 'kept', label: `Cumple los ${right.rows.length} requisitos (${result.rows.length})` },
        { tone: 'focus', label: `Requisitos obligatorios (${right.rows.length})` },
        { tone: 'removed', label: 'Candidato incompleto (no entra)' },
      ],
    };
  }

  return null;
}
