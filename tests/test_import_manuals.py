import importlib.util
from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

SPEC = importlib.util.spec_from_file_location("import_manuals", Path(__file__).resolve().parents[1] / "scripts/import_manuals.py")
tool = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(tool)


class NormalizationTests(unittest.TestCase):
    def test_quantity_preserves_unknown_zero_and_precision(self):
        for value in [None, "", "AR", "NaN", "Infinity", "-1", "bad"]:
            self.assertIsNone(tool.parse_quantity(value), value)
        self.assertEqual(tool.parse_quantity("0"), "0")
        self.assertEqual(tool.parse_quantity("0.250"), "0.250")

    def test_informational_rows_not_orderable(self):
        self.assertEqual(tool.classify("", "Not Used On This Model"), "not_applicable")
        self.assertEqual(tool.classify("", "SEE ITEM #21"), "missing_part_number")
        self.assertEqual(tool.classify("NOTE", "2ND GEAR"), "reference")
        self.assertEqual(tool.classify("REF", "Reference Only"), "reference")
        self.assertEqual(tool.classify("N.S.S.", "Housing"), "not_sold_separately")
        self.assertEqual(tool.classify("001-A", "Part"), "part")

    def test_sql_escaping_and_null(self):
        self.assertEqual(tool.sql_value("O'Ring\\tool"), "'O''Ring\\tool'")
        self.assertEqual(tool.sql_value(None), "NULL")

    def test_bti_repeated_titles_stay_separate_and_source_unchanged(self):
        temp_root = Path(__file__).absolute().parent / ".tmp"
        temp_root.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=temp_root) as folder:
            root = Path(folder)
            db = root / "fixture.db"
            pdf = root / "fixture.pdf"
            pdf.write_bytes(b"fixture")
            with closing(sqlite3.connect(db)) as c:
                c.executescript('''
                  create table grupos_principales(id integer, nombre text, total_subgrupos integer, total_partes integer);
                  create table indice_subgrupos(id integer, grupo_principal text, subgrupo_titulo text, pagina_pdf integer, pagina_manual text, total_items integer);
                  create table partes(id integer, grupo_principal text, subgrupo_titulo text, pagina_pdf integer, pagina_manual text, pos text, codigo_parte text, descripcion text, nota text, cantidad text, unidad_medida text);
                  insert into grupos_principales values(1, 'G', 2, 2);
                  insert into indice_subgrupos values(1, 'G', 'Same title', 3, '1', 1), (2, 'G', 'Same title', 5, '3', 1);
                  insert into partes values(1, 'G', 'Same title', 3, '1', '1', '001-A', 'A', '', '0', 'EA'),
                    (2, 'G', 'Same title', 5, '3', '1', '001-A', 'A', '', '2', 'EA');
                ''')
                c.commit()
            source = {"code": "test", "adapter": "bti", "title": "Test", "manufacturer": "Test",
                      "database": str(db), "pdf": str(pdf)}
            pdf_info = {"page_count": 5, "sha256": tool.digest(pdf), "bytes": 7}
            before = tool.digest(db)
            first, audit = tool.normalize(source, pdf_info)
            second, _ = tool.normalize(source, pdf_info)
            self.assertEqual(first, second)
            self.assertEqual(tool.digest(db), before)
            self.assertTrue(all(check["ok"] for check in audit["checks"] if check["severity"] == "error"))
            self.assertFalse(next(c["ok"] for c in audit["checks"] if c["name"] == "distinct_title_metadata"))
            self.assertEqual(len(first["part_occurrences"]), 2)
            self.assertNotEqual(first["part_occurrences"][0]["section_id"], first["part_occurrences"][1]["section_id"])
            self.assertEqual(first["part_occurrences"][0]["part_number"], "001-A")
            self.assertEqual(first["part_occurrences"][0]["pdf_page"], 3)
            self.assertEqual(first["part_occurrences"][0]["printed_label"], "1")
            # PDF changes produce a new immutable catalog version.
            changed, _ = tool.normalize(source, {**pdf_info, "sha256": "different"})
            self.assertNotEqual(first["manual"]["id"], changed["manual"]["id"])
            # A deliberate prefix-only demo keeps all catalog rows and original references.
            import pymupdf
            with pymupdf.open() as full:
                for number in range(1, 6):
                    full.new_page().insert_text((72, 72), f'Page {number}')
                full.save(root / 'full.pdf')
                with pymupdf.open() as prefix:
                    prefix.insert_pdf(full, from_page=0, to_page=2)
                    prefix.save(root / 'demo.pdf')
                with pymupdf.open() as wrong:
                    wrong.insert_pdf(full, from_page=1, to_page=3)
                    wrong.save(root / 'wrong.pdf')
            demo_source = {**source, 'pdf': str(root / 'full.pdf'), 'demo_pdf': str(root / 'demo.pdf')}
            demo, demo_audit = tool.normalize(demo_source)
            self.assertEqual(demo['manual']['pdf_page_count'], 5)
            self.assertEqual(demo['manual']['pdf_available_page_count'], 3)
            self.assertEqual(len(demo['part_occurrences']), 2)
            self.assertEqual(demo['part_occurrences'][1]['pdf_page'], 5)
            self.assertEqual(demo['manual']['pdf_sha256'], tool.digest(root / 'demo.pdf'))
            self.assertTrue(all(c['ok'] for c in demo_audit['checks'] if c['severity'] == 'error'))
            warning = next(c for c in demo_audit['checks'] if c['name'] == 'demo_pdf_partial')
            self.assertEqual(warning['detail']['references_without_pdf'], 1)
            with self.assertRaises(ValueError):
                tool.normalize({**demo_source, 'demo_pdf': str(root / 'wrong.pdf')})
            # A small PDF without explicit demo configuration still fails page-bound checks.
            invalid, invalid_audit = tool.normalize({**source, 'pdf': str(root / 'demo.pdf')})
            self.assertFalse(next(c['ok'] for c in invalid_audit['checks'] if c['name'] == 'pdf_page_bounds'))


if __name__ == "__main__":
    unittest.main()
