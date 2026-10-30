"""Discovery and adapters for the additional DANA SQLite families.

Sources are opened read-only. TXT files are metadata, never executable input.
"""
from collections import Counter
from pathlib import Path
import re
import sqlite3
import unicodedata
from contextlib import closing


def folded(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(value)) if not unicodedata.combining(c)).casefold()


def identifier(value):
    return re.sub(r'[^a-z0-9]', '', folded(value))


def filename_key(path):
    return identifier(Path(path).stem.replace('Converter', 'convertidor').replace('converter', 'convertidor'))


def metadata_text(path):
    data = Path(path).read_bytes()
    try:
        return data.decode('utf-8-sig')
    except UnicodeDecodeError:
        return data.decode('cp1252')


def read_identification(path):
    aliases = {'marca': 'manufacturer', 'clase': 'manual_class', 'tipo': 'equipment_type',
               'modelo': 'model', 'numerodeparte': 'part_number', 'codigodeldocumento': 'document_code',
               'edicionrevision': 'edition_revision'}
    result = {}
    for number, line in enumerate(metadata_text(path).splitlines(), 1):
        if not line.strip():
            continue
        if ':' not in line:
            raise ValueError(f'{Path(path).name}:{number}: se esperaba Campo: valor')
        key, value = line.split(':', 1)
        key = identifier(key)
        if key not in aliases or aliases[key] in result:
            raise ValueError(f'{Path(path).name}:{number}: campo desconocido o repetido')
        result[aliases[key]] = value.strip()
    if set(result) != set(aliases.values()):
        raise ValueError(f'{Path(path).name}: faltan campos de identificación')
    for key in ('manufacturer', 'manual_class', 'equipment_type', 'model'):
        if not result[key]:
            raise ValueError(f'{Path(path).name}: {key} no puede estar vacío')
    if folded(result['manual_class']) not in ('equipo', 'componente'):
        raise ValueError('Clase debe ser Equipo o Componente')
    result['manual_class'] = result['manual_class'].capitalize()
    for key in ('part_number', 'document_code', 'edition_revision'):
        if not result[key] or re.fullmatch(r'[.\-\s]+', result[key]) or folded(result[key]) in ('no hay', 'n/a'):
            result[key] = None
    result['part_number_applicable'] = folded(result['part_number'] or '') != 'no aplica'
    if not result['part_number_applicable']:
        result['part_number'] = None
    return result


def discover_sources(root):
    root = Path(root).absolute()
    sources, ignored = [], []
    pdfs = sorted(root.rglob('*.pdf'))
    dbs = sorted(root.rglob('*.db'))
    used = set()
    for db in dbs:
        if db.name.casefold() == 'thumbs.db':
            ignored.append({'file': str(db), 'reason': 'Windows thumbnail cache, not a manual database'})
            continue
        with db.open('rb') as stream:
            if stream.read(16) != b'SQLite format 3\x00':
                raise ValueError(f'No es SQLite: {db}')
        matches = [p for p in pdfs if p.parent == db.parent and filename_key(p) == filename_key(db)]
        if len(matches) != 1:
            raise ValueError(f'PDF no inequívoco para {db.name}: {len(matches)} candidatos')
        pdf = matches[0]
        text = pdf.with_suffix('.txt')
        if not text.is_file():
            raise ValueError(f'Falta identificación: {text.name}')
        metadata = read_identification(text)
        with closing(sqlite3.connect(db.as_uri() + '?mode=ro', uri=True)) as conn:
            columns = {r[1] for r in conn.execute('pragma table_info(partes)')}
        if {'id_subgrupo', 'numero_parte', 'pagina_pdf'} <= columns:
            adapter = 'dana_converter'
        elif {'codigo_subgrupo', 'part_number', 'qty', 'pagina_tabla'} <= columns:
            adapter = 'dana_component'
        else:
            raise ValueError(f'Estructura de partes no compatible: {db.name}')
        code = 'dana-' + re.sub(r'[^a-z0-9]+', '-', folded(db.stem)).strip('-')
        kind = metadata['equipment_type'].split('/')[0].strip()
        title = f'Dana Spicer — {kind} {metadata["model"]}'
        if metadata['edition_revision']:
            title += f' — {metadata["edition_revision"]}'
        sources.append({'code': code, 'adapter': adapter, 'title': title, **metadata,
                        'database': str(db), 'pdf': str(pdf), 'metadata_file': str(text),
                        'search_aliases': ['DANA', 'DANA-SPICER', 'DANASPICER', db.stem]})
        used.add(pdf)
    if set(pdfs) != used:
        raise ValueError('PDF sin base asociada: ' + ', '.join(p.name for p in set(pdfs) - used))
    if len({s['code'] for s in sources}) != len(sources) or not sources:
        raise ValueError('Se requiere al menos un manual y códigos únicos')
    return sources, ignored


def page_numbers(value):
    if value is None or str(value).strip().casefold() in ('', '-', 'n/a', 'none', 'null'):
        return set()
    pages = set()
    for token in re.split(r'[,;]', str(value)):
        token = token.strip()
        if re.fullmatch(r'\d+', token):
            pages.add(int(token))
        elif re.fullmatch(r'\d+\s*-\s*\d+', token):
            first, last = map(int, token.split('-'))
            if first > last:
                raise ValueError('Rango de páginas invertido')
            pages.update(range(first, last + 1))
        else:
            raise ValueError(f'Referencia de página no reconocida: {value!r}')
    return pages


def component_adapter(conn, parts, section, page, occurrence, check, result, pdf_info):
    subgroups = [dict(r) for r in conn.execute('select * from subgrupos order by id')]
    section_map, definitions = {}, {}
    bad_keys = []
    for row in subgroups:
        key = (row.get('manual_id'), str(row.get('codigo_subgrupo', row.get('codigo'))))
        if key in section_map:
            bad_keys.append(key)
        section_map[key] = section(f'subgroup:{row["id"]}', row['nombre_subgrupo'], 'subgroup', row)
        definitions[key] = row
    check('unique_section_keys', not bad_keys, bad_keys)
    linked = Counter()
    actual_pages = {key: set() for key in section_map}
    bad_links, bad_names, bad_illustrations = [], [], []
    for row in parts:
        key = (row.get('manual_id'), str(row['codigo_subgrupo']))
        sid = section_map.get(key)
        if sid is None:
            bad_links.append(row['id'])
            continue
        linked[key] += 1
        if row['nombre_subgrupo'] != definitions[key]['nombre_subgrupo']:
            bad_names.append(row['id'])
        physical = row['pagina_tabla']
        actual_pages[key].add(physical)
        mapped = {**row, 'cantidad': None if row['qty'] is None else str(row['qty']),
                  'descripcion': row['description'], 'pagina_pdf': physical}
        notes = row.get('observaciones') or ''
        category = 'not_applicable' if folded(row.get('no_usado', '')) in ('si', 'yes', 'true', '1') else None
        occurrence(mapped, sid, row['part_number'], str(row['item']) if row['item'] is not None else '',
                   None, '', notes, source_row=row, classification=category)
        page(sid, physical, None)
        for illustration in page_numbers(row.get('pagina_ilustracion')):
            if not 1 <= illustration <= pdf_info['page_count']:
                bad_illustrations.append(row['id'])
    check('unambiguous_section_links', not bad_links, bad_links)
    check('section_names_match', not bad_names, bad_names)
    mismatched_totals, bad_pages, empty_pages = [], [], []
    for key, row in definitions.items():
        if linked[key] != row['total_partes']:
            mismatched_totals.append(row['id'])
        if 'paginas_tabla' in row:
            expected = page_numbers(row['paginas_tabla'])
        else:
            expected = set(range(row['pagina_tabla_inicio'], row['pagina_tabla_fin'] + 1))
        if actual_pages[key] - expected:
            bad_pages.append({'subgroup': row['id'], 'declared': sorted(expected), 'actual': sorted(actual_pages[key])})
        if expected - actual_pages[key]:
            empty_pages.append({'subgroup': row['id'], 'pages': sorted(expected - actual_pages[key])})
        # The source index can include an empty continuation table. Preserve
        # every declared page even when it has no SQLite occurrence.
        for physical in expected:
            page(section_map[key], physical, None)
        for illustration in page_numbers(row.get('pagina_ilustracion')):
            if not 1 <= illustration <= pdf_info['page_count']:
                bad_illustrations.append('subgroup:' + str(row['id']))
    check('section_totals', not mismatched_totals, mismatched_totals)
    check('declared_pages_match', not bad_pages, bad_pages)
    check('declared_pages_without_parts', not empty_pages, empty_pages, 'warning')
    check('section_page_bounds', all(1 <= p['pdf_page'] <= pdf_info['page_count'] for p in result['section_pages']), 'All declared table pages must exist in the PDF')
    check('illustration_page_bounds', not bad_illustrations, bad_illustrations)
    return {'parts': len(parts), 'subgroups': len(subgroups)}


def supplementary_rows(conn, manual_id, stable_id, result, check):
    allowed = {'manual_info', 'recomendaciones_stock', 'bridas_especificaciones'}
    tables = {r[0] for r in conn.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%'")}
    check('all_source_tables_supported', not (tables - allowed - {'partes', 'subgrupos'}), sorted(tables))
    for table in sorted(tables & allowed):
        records = [dict(r) for r in conn.execute(f'select * from "{table}" order by 1')]
        keys = set()
        for row in records:
            key = next((str(row[field]) for field in ('id', 'campo', 'manual_id', 'clase') if field in row), None)
            if key is None or key in keys:
                raise ValueError(f'Clave adicional desconocida o repetida en {table}')
            keys.add(key)
            result['supplementary'].append({'id': stable_id(manual_id, table, key), 'manual_id': manual_id,
                'source_table': table, 'source_key': key, 'source_data': row})
        if table == 'manual_info' and len(records) == 1 and 'total_partes' in records[0]:
            row = records[0]
            check('manual_part_total', row['total_partes'] == len(result['part_occurrences']), row['total_partes'])
            check('manual_section_total', row['total_subgrupos'] == len(result['sections']), row['total_subgrupos'])
