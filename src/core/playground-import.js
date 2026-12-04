const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_ROWS = 20000;
const IDENTIFIER = /^[A-Za-z_][A-Za-z_0-9]*$/;
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const TXT_TYPE_MAP = {
  number: 'number',
  numero: 'number',
  num: 'number',
  int: 'number',
  integer: 'number',
  float: 'number',
  decimal: 'number',
  string: 'string',
  texto: 'string',
  text: 'string',
};

function isValidIdentifier(name) {
  return typeof name === 'string' && IDENTIFIER.test(name) && !RESERVED.has(name);
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function detectCsvDelimiter(text) {
  let quoted = false, commas = 0, semicolons = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') i++;
      else if (char === '"') quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === '\n' || char === '\r') {
      break;
    } else if (char === ',') {
      commas++;
    } else if (char === ';') {
      semicolons++;
    }
  }
  return semicolons > 0 && commas === 0 ? ';' : ',';
}

function csvRows(text, delimiter = ',') {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === delimiter || char === '\n' || char === '\r') {
      row.push(field); field = ''; closed = false;
      if (char !== delimiter) {
        rows.push(row); row = [];
        if (char === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (char === '"' || closed) throw Error('CSV inválido: revisa las comillas.');
    else field += char;
  }
  if (quoted) throw Error('CSV inválido: falta cerrar una comilla.');
  if (field || row.length || closed) rows.push([...row, field]);
  while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}

function validateRows(rows) {
  if (!Array.isArray(rows)) throw Error('Cada tabla debe contener un arreglo de filas.');
  if (!rows.length) throw Error('El archivo necesita al menos una fila de datos.');
  if (rows.length > MAX_ROWS) throw Error('El archivo supera el límite de 20 000 filas.');
  if (rows.some(row => !isPlainObject(row))) throw Error('Cada fila debe ser un objeto con columnas.');
  const columns = Object.keys(rows[0]);
  if (!columns.length || columns.some(column => !isValidIdentifier(column))) throw Error('Usa nombres de columnas como id, nombre o precio_total.');
  const types = Object.fromEntries(columns.map(column => [column, typeof rows[0][column]]));
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const keys = Object.keys(row);
    if (keys.length !== columns.length || columns.some(column => !Object.hasOwn(row, column))) throw Error(`La fila ${i + 1} no tiene las mismas columnas.`);
    for (const column of columns) {
      const value = row[column];
      if (!['string', 'number'].includes(typeof value) || typeof value === 'number' && !Number.isFinite(value)) throw Error(`Valor inválido en ${column}, fila ${i + 1}: usa texto o números finitos.`);
      if (typeof value !== types[column]) throw Error(`La columna ${column} cambia de tipo en la fila ${i + 1}.`);
    }
  }
  return rows;
}

function validateTableMap(rawTables) {
  if (!isPlainObject(rawTables)) throw Error('El campo "tablas" debe ser un objeto con pares NombreTabla: [...].');
  const entries = Object.entries(rawTables);
  if (!entries.length) throw Error('El documento JSON no contiene tablas.');
  const tables = {};
  for (const [name, rows] of entries) {
    if (!isValidIdentifier(name)) throw Error(`Nombre de tabla inválido: "${name}". Usa letras, números o guion bajo y comienza con una letra o guion bajo.`);
    try { tables[name] = validateRows(rows); }
    catch (error) { throw Error(`${name}: ${error.message}`); }
  }
  return tables;
}

function parseJsonDocument(filename, text) {
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw Error('JSON inválido: revisa la sintaxis del archivo.'); }

  if (Array.isArray(data)) {
    const name = filename.replace(/\.json$/i, '');
    if (!isValidIdentifier(name)) throw Error('El nombre de tabla debe usar letras, números o guion bajo y comenzar con una letra o guion bajo.');
    return { format: 'json-table', title: '', description: '', tables: { [name]: validateRows(data) } };
  }

  if (!isPlainObject(data)) {
    throw Error('El JSON debe ser un arreglo de filas o un objeto con "tablas".');
  }

  const rawTables = data.tablas ?? data.tables ?? data.relations;
  if (rawTables !== undefined) {
    if (data.version !== undefined && data.version !== 1) {
      throw Error('Versión de documento no admitida. Usa "version": 1.');
    }
    const title = data.proyecto ?? data.title ?? data.nombre ?? data.group ?? '';
    if (typeof title !== 'string') throw Error('El campo "proyecto" debe ser texto.');
    const description = data.descripcion ?? data.description ?? '';
    if (typeof description !== 'string') throw Error('El campo "descripcion" debe ser texto.');
    return {
      format: 'json-project',
      title: title.trim(),
      description: description.trim(),
      tables: validateTableMap(rawTables),
    };
  }

  const entries = Object.entries(data);
  if (entries.length && entries.every(([, value]) => Array.isArray(value))) {
    return {
      format: 'json-project',
      title: '',
      description: '',
      tables: validateTableMap(data),
    };
  }

  throw Error('El JSON debe ser un arreglo de filas o un objeto con "tablas": { "Nombre": [...] }.');
}

function parseCsvTable(filename, text) {
  const name = filename.replace(/\.csv$/i, '');
  if (!isValidIdentifier(name)) throw Error('El nombre de tabla debe usar letras, números o guion bajo y comenzar con una letra o guion bajo.');
  const clean = text.replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(clean);
  const records = csvRows(clean, delimiter);
  const columns = records.shift()?.map(column => column.trim());
  if (!columns?.length || columns.some(column => !isValidIdentifier(column))) throw Error('Usa nombres de columnas como id, nombre o precio_total.');
  if (new Set(columns).size !== columns.length) throw Error('Hay una columna repetida.');
  if (!records.length) throw Error('El archivo necesita al menos una fila de datos.');
  if (records.length > MAX_ROWS) throw Error('El archivo supera el límite de 20 000 filas.');
  for (let i = 0; i < records.length; i++) {
    if (records[i].length !== columns.length) throw Error(`La fila ${i + 2} no tiene ${columns.length} columnas.`);
    if (records[i].some(value => value === '')) throw Error(`La fila ${i + 2} tiene una celda vacía.`);
  }
  const numeric = columns.map((_, index) => records.every(values => NUMBER.test(values[index]) && Number.isFinite(Number(values[index]))));
  const rows = records.map(record => Object.fromEntries(columns.map((column, index) => [column, numeric[index] ? Number(record[index]) : record[index]])));
  return { name, rows: validateRows(rows) };
}

export function parseTableFile(filename, text) {
  const match = /^(.+)\.(csv|json)$/i.exec(filename);
  if (!match) throw Error('Elige un archivo CSV o JSON.');
  if (new Blob([text]).size > MAX_FILE_SIZE) throw Error('El archivo supera 2 MB.');
  if (match[2].toLowerCase() === 'json') {
    const name = match[1];
    if (!isValidIdentifier(name)) throw Error('El nombre de tabla debe usar letras, números o guion bajo y comenzar con una letra o guion bajo.');
    let rows;
    try { rows = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw Error('JSON inválido: revisa la sintaxis del archivo.'); }
    if (!Array.isArray(rows)) throw Error('El JSON debe contener un arreglo de filas.');
    return { name, rows: validateRows(rows) };
  }
  return parseCsvTable(filename, text);
}

function groupFields(line) {
  const fields = [];
  let value = '', quoteChar = '', closed = false, started = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoteChar) {
      if (char === quoteChar && line[i + 1] === quoteChar) { value += quoteChar; i++; }
      else if (char === quoteChar) { quoteChar = ''; closed = true; }
      else value += char;
    } else if (char === ',') {
      fields.push({ value: value.trim(), quoted: closed });
      value = ''; closed = false; started = false;
    } else if ((char === "'" || char === '"') && !started && !value.trim()) {
      value = ''; quoteChar = char; started = true;
    } else if (char === "'" || char === '"' || (closed && !/\s/.test(char))) {
      throw Error('Comillas inválidas en una fila.');
    } else if (!closed) {
      value += char;
      if (!/\s/.test(char)) started = true;
    }
  }
  if (quoteChar) throw Error('Falta cerrar una comilla en una fila.');
  fields.push({ value: value.trim(), quoted: closed });
  return fields;
}

function parseTxtColumns(schema, tableName) {
  const parts = schema.split(',').map(part => part.trim()).filter(Boolean);
  if (!parts.length) throw Error(`Falta el esquema de ${tableName}.`);
  const columns = parts.map(part => {
    const pieces = part.split(/\s*:\s*/);
    if (pieces.length === 1) {
      const [column] = pieces;
      if (!isValidIdentifier(column)) throw Error(`Columna inválida en ${tableName}: "${column}".`);
      return { name: column, type: null };
    }
    if (pieces.length === 2) {
      const [column, rawType] = pieces;
      const type = TXT_TYPE_MAP[rawType.toLowerCase()];
      if (!isValidIdentifier(column) || !type) {
        throw Error(`Columna o tipo inválido en ${tableName}. Usa columna:number, columna:string o deja el tipo vacío para inferirlo.`);
      }
      return { name: column, type };
    }
    throw Error(`Columna o tipo inválido en ${tableName}. Usa columna:number o columna:string.`);
  });
  if (new Set(columns.map(column => column.name)).size !== columns.length) throw Error(`Hay una columna repetida en ${tableName}.`);
  return columns;
}

export function parseTableGroup(filename, text) {
  if (!/\.txt$/i.test(filename)) throw Error('El grupo debe ser un archivo TXT.');
  if (new Blob([text]).size > MAX_FILE_SIZE) throw Error('El archivo supera 2 MB.');
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('--') && !line.startsWith('#') && !line.startsWith('//'));
  const group = /^(?:group|proyecto)\s*:\s*(.+)$/i.exec(lines.shift() || '');
  if (!group) throw Error('El archivo debe comenzar con group: NOMBRE o proyecto: NOMBRE.');
  let description = '';
  const descMatch = /^(?:description|descripcion)\s*:\s*(.*)$/i.exec(lines[0] || '');
  if (descMatch) {
    description = descMatch[1].trim();
    lines.shift();
  }
  const tables = {};
  let position = 0;
  while (position < lines.length) {
    const header = lines[position++];
    let match = /^([A-Za-z_][A-Za-z_0-9]*)\s*=\s*\{$/.exec(header);
    if (!match) {
      const splitMatch = /^([A-Za-z_][A-Za-z_0-9]*)\s*=$/.exec(header);
      if (splitMatch && lines[position] === '{') {
        match = splitMatch;
        position++;
      }
    }
    if (!match || RESERVED.has(match[1])) throw Error(`Se esperaba NombreTabla = { cerca de la línea ${position + 1}.`);
    const name = match[1];
    if (Object.hasOwn(tables, name)) throw Error(`Relación repetida: ${name}.`);
    const schema = lines[position++];
    if (!schema || schema === '}') throw Error(`Falta el esquema de ${name}.`);
    const columns = parseTxtColumns(schema, name);
    const rawRows = [];
    while (position < lines.length && lines[position] !== '}') {
      const line = lines[position++];
      let fields;
      try { fields = groupFields(line); }
      catch (error) { throw Error(`${name}, fila ${rawRows.length + 1}: ${error.message}`); }
      if (fields.length !== columns.length || fields.some(field => field.value === '')) {
        throw Error(`${name}, fila ${rawRows.length + 1}: se esperaban ${columns.length} valores no vacíos.`);
      }
      rawRows.push(fields);
      if (rawRows.length > MAX_ROWS) throw Error(`${name} supera el límite de 20 000 filas.`);
    }
    if (lines[position++] !== '}') throw Error(`Falta cerrar la relación ${name} con }.`);
    if (!rawRows.length) throw Error(`${name}: El archivo necesita al menos una fila de datos.`);

    const resolvedTypes = columns.map((column, index) => {
      if (column.type) return column.type;
      const isNumeric = rawRows.every(fields => !fields[index].quoted && NUMBER.test(fields[index].value) && Number.isFinite(Number(fields[index].value)));
      return isNumeric ? 'number' : 'string';
    });

    const rows = rawRows.map((fields, rowIndex) => {
      const row = {};
      for (let i = 0; i < columns.length; i++) {
        const column = columns[i].name;
        if (resolvedTypes[i] === 'number') {
          if (!NUMBER.test(fields[i].value) || !Number.isFinite(Number(fields[i].value))) {
            throw Error(`${name}, fila ${rowIndex + 1}: ${column} debe ser un número.`);
          }
          row[column] = Number(fields[i].value);
        } else {
          row[column] = fields[i].value;
        }
      }
      return row;
    });

    try { tables[name] = validateRows(rows); }
    catch (error) { throw Error(`${name}: ${error.message}`); }
  }
  if (!Object.keys(tables).length) throw Error('El grupo no contiene relaciones.');
  return { title: group[1].trim(), description, tables };
}

export function parseImportFile(filename, text) {
  const match = /^(.+)\.(csv|json|txt)$/i.exec(filename);
  if (!match) throw Error('Elige un archivo CSV, JSON o TXT.');
  if (new Blob([text]).size > MAX_FILE_SIZE) throw Error('El archivo supera 2 MB.');
  const ext = match[2].toLowerCase();
  if (ext === 'txt') {
    const group = parseTableGroup(filename, text);
    return { format: 'txt-group', title: group.title, description: group.description, tables: group.tables };
  }
  if (ext === 'json') {
    return parseJsonDocument(filename, text);
  }
  const { name, rows } = parseCsvTable(filename, text);
  return { format: 'csv-table', title: '', description: '', tables: { [name]: rows } };
}

export const IMPORT_TEMPLATES = [
  {
    id: 'json-project',
    label: 'JSON multi-tabla',
    badge: 'Recomendado',
    filename: 'tienda-proyecto.json',
    mime: 'application/json;charset=utf-8',
    summary: 'Un solo archivo con metadatos del proyecto y varias tablas relacionadas.',
    content: JSON.stringify({
      version: 1,
      proyecto: 'Tienda escolar',
      descripcion: 'Clientes y pedidos para practicar selección, proyección y join.',
      tablas: {
        Clientes: [
          { idCliente: 1, nombre: 'Ana', ciudad: 'Puebla' },
          { idCliente: 2, nombre: 'Luis', ciudad: 'Mérida' },
          { idCliente: 3, nombre: 'Sofía', ciudad: 'Puebla' },
        ],
        Pedidos: [
          { idPedido: 101, idCliente: 1, total: 450 },
          { idPedido: 102, idCliente: 2, total: 320 },
          { idPedido: 103, idCliente: 1, total: 180 },
        ],
      },
    }, null, 2) + '\n',
  },
  {
    id: 'txt-group',
    label: 'TXT multi-tabla',
    badge: 'Compatible con RelaX',
    filename: 'biblioteca-grupo.txt',
    mime: 'text/plain;charset=utf-8',
    summary: 'Bloques legibles por tabla; admite tipos explícitos o inferidos y comentarios.',
    content: `-- Ejemplo de documento TXT multi-tabla (compatible con RelaX)
proyecto: Biblioteca
descripcion: Libros y autores de ejemplo

Libro = {
id:number, titulo:string, idAutor:number
1, 'Estructura de Datos', 10
2, 'Bases de Datos', 20
}

Autor = {
idAutor, nombre, pais
10, 'Ana Pérez', México
20, 'Luis Gómez', Chile
}
`,
  },
  {
    id: 'csv-table',
    label: 'CSV (una tabla)',
    badge: 'Hoja de cálculo',
    filename: 'Personas.csv',
    mime: 'text/csv;charset=utf-8',
    summary: 'Una tabla por archivo; admite coma (,) o punto y coma (;) de Excel.',
    content: `id,nombre,ciudad,edad
1,Ana,Puebla,24
2,Luis,Monterrey,31
3,María,Puebla,28
`,
  },
];
