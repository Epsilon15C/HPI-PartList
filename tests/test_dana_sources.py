from contextlib import closing
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import import_manuals as tool
from dana_sources import discover_sources, read_identification, page_numbers


class DanaSourcesTests(unittest.TestCase):
    def setUp(self):
        temp_root = Path(__file__).resolve().parent / '.tmp'
        temp_root.mkdir(exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(dir=temp_root)
        self.root = Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)

    def identification(self, model='C323.5-40', revision='28/10/2015'):
        return ('MARCA: DANA SPICER\nClase: Componente\nTipo: Convertidor\n'
                f'Modelo: {model}\nNúmero de parte: 000426\n'
                f'Código del documento:-\nEdición/revisión:{revision}\n')

    def test_metadata_keeps_identifiers_and_handles_encoding_and_missing_values(self):
        text = self.root / 'manual.txt'
        text.write_bytes(self.identification(revision='.-').encode('cp1252'))
        parsed = read_identification(text)
        self.assertEqual(parsed['part_number'], '000426')
        self.assertEqual(parsed['model'], 'C323.5-40')
        self.assertIsNone(parsed['document_code'])
        self.assertIsNone(parsed['edition_revision'])
        text.write_text(self.identification() + 'Modelo: repeated\n', encoding='utf-8')
        with self.assertRaises(ValueError):
            read_identification(text)

    def test_discovery_pairs_editions_and_ignores_windows_thumbnail_cache(self):
        for year in ('2015', '2019'):
            db = self.root / f'convertidor_C323.5-40_{year}.db'
            with closing(sqlite3.connect(db)) as conn:
                conn.execute('create table partes(id_subgrupo integer,numero_parte text,pagina_pdf integer)')
                conn.commit()
            pdf = self.root / f'Converter_C323.5-40_{year}.pdf'
            pdf.write_bytes(b'fixture')
            pdf.with_suffix('.txt').write_text(self.identification(revision=f'01/01/{year}'), encoding='utf-8')
        (self.root / 'Thumbs.db').write_bytes(b'not sqlite')
        sources, ignored = discover_sources(self.root)
        self.assertEqual(len(sources), 2)
        self.assertEqual(len({s['code'] for s in sources}), 2)
        self.assertEqual(len(ignored), 1)
        for source in sources:
            year = Path(source['database']).stem[-4:]
            self.assertIn(year, source['pdf'])
            self.assertIn(year, source['edition_revision'])
        # Unpaired sources must not be guessed.
        (self.root / 'unpaired.pdf').write_bytes(b'fixture')
        with self.assertRaises(ValueError):
            discover_sources(self.root)

    def test_component_preserves_original_rows_flags_and_empty_continuations(self):
        db = self.root / 'component.db'
        pdf = self.root / 'component.pdf'
        pdf.write_bytes(b'fixture')
        with closing(sqlite3.connect(db)) as conn:
            conn.executescript('''
                create table manual_info(manual_id text,total_partes integer,total_subgrupos integer);
                create table subgrupos(id integer,manual_id text,codigo_subgrupo text,nombre_subgrupo text,paginas_tabla text,pagina_ilustracion text,total_partes integer);
                create table partes(id integer,manual_id text,codigo_subgrupo text,nombre_subgrupo text,item text,part_number text,qty text,description text,description_es text,observaciones text,pagina_tabla integer,pagina_ilustracion text,no_usado text);
                create table recomendaciones_stock(clase text,categoria text,descripcion text);
                insert into manual_info values('M',2,2);
                insert into subgrupos values(8,'M','01','Same title','3,4','None',1),(9,'M','02','Same title','5','6',1);
                insert into partes values(149,'M','01','Same title','1','001-A','AR','A','Traduccion','Nota',3,'N/A','NO'),(150,'M','02','Same title','1','002-A','0','B','','',5,'6','SI');
                insert into recomendaciones_stock values('A','Wear','Preserve');
            ''')
            conn.commit()
        source = {'code': 'test-component', 'adapter': 'dana_component', 'title': 'Test',
                  'manufacturer': 'DANA SPICER', 'database': str(db), 'pdf': str(pdf)}
        pdf_info = {'page_count': 6, 'sha256': tool.digest(pdf), 'bytes': 7}
        before = tool.digest(db)
        catalog, audit = tool.normalize(source, pdf_info)
        self.assertEqual(tool.digest(db), before)
        self.assertTrue(all(c['ok'] for c in audit['checks'] if c['severity'] == 'error'))
        first, second = catalog['part_occurrences']
        self.assertIsNone(first['quantity_numeric'])
        self.assertEqual(first['quantity_text'], 'AR')
        self.assertEqual(first['source_data']['description_es'], 'Traduccion')
        self.assertEqual(first['notes'], 'Nota')
        self.assertEqual(second['quantity_numeric'], '0')
        self.assertEqual(second['classification'], 'not_applicable')
        self.assertNotEqual(first['section_id'], second['section_id'])
        self.assertEqual({p['pdf_page'] for p in catalog['section_pages']}, {3, 4, 5})
        self.assertEqual({p['source_key'] for p in catalog['supplementary']}, {'M', 'A'})
        self.assertFalse(next(c['ok'] for c in audit['checks'] if c['name'] == 'declared_pages_without_parts'))
        with closing(sqlite3.connect(db)) as conn:
            conn.execute("update partes set pagina_tabla=7 where id=149")
            conn.commit()
        _, bad = tool.normalize(source, pdf_info)
        self.assertFalse(next(c['ok'] for c in bad['checks'] if c['name'] == 'pdf_page_bounds'))
        self.assertFalse(next(c['ok'] for c in bad['checks'] if c['name'] == 'declared_pages_match'))

    def test_page_ranges_do_not_invent_missing_illustrations(self):
        self.assertEqual(page_numbers('3, 5-7'), {3, 5, 6, 7})
        for value in (None, '', 'N/A', 'None', '-'):
            self.assertEqual(page_numbers(value), set())
        for value in ('7-3', 'see drawing', '1,invalid'):
            with self.assertRaises(ValueError):
                page_numbers(value)


if __name__ == '__main__':
    unittest.main()
