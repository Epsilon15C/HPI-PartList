"""Read-only adapters, reproducible audit and transactional SQL generation.

No network, no modification of sources, no cloud credentials. Generated outputs
contain the company's catalog and must remain private.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from contextlib import closing
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import sqlite3
import sys
import uuid

from dana_sources import (discover_sources, read_identification, metadata_text,
                          component_adapter, supplementary_rows)

ADAPTER_VERSION = "1.0.0"
NAMESPACE = uuid.UUID("909bb045-c4fa-4c48-a759-4935c3b2465b")


def stable_id(*parts):
    return str(uuid.uuid5(NAMESPACE, json.dumps(parts, ensure_ascii=False)))


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def parse_quantity(value):
    """Never turn AR, missing, non-finite or invalid values into zero."""
    try:
        text = str(value).strip() if value is not None else ""
        result = Decimal(text)
        if not result.is_finite() or result < 0:
            return None
        return format(result, "f")
    except InvalidOperation:
        return None


def classify(part_number, description):
    number = (part_number or "").strip().upper()
    desc = (description or "").strip().upper()
    if desc == "NOT USED ON THIS MODEL":
        return "not_applicable"
    if number in {"REF", "NOTE"}:
        return "reference"
    if number in {"N.S.S.", "NSS"}:
        return "not_sold_separately"
    if not number:
        return "missing_part_number"
    return "part"


def rows(connection, table):
    # Table names come only from fixed adapter definitions, never user input.
    return [dict(r) for r in connection.execute(f'SELECT * FROM "{table}" ORDER BY 1')]


def pdf_metadata(path):
    import pymupdf
    with pymupdf.open(path) as doc:
        return {"page_count": len(doc), "bytes": path.stat().st_size,
                "sha256": digest(path)}


def normalize(source, pdf_info=None):
    # absolute() avoids requiring Windows handle-resolution privileges on
    # read-only source directories; opening/hashing still validates access.
    db = Path(source["database"]).absolute()
    pdf = Path(source["pdf"]).absolute()
    db_hash = digest(db)
    info = pdf_info if pdf_info is not None else pdf_metadata(pdf)
    demo_pdf = Path(source['demo_pdf']).absolute() if source.get('demo_pdf') else None
    demo_info = None
    if demo_pdf:
        demo_info = pdf_metadata(demo_pdf)
        if not 0 < demo_info['page_count'] < info['page_count']:
            raise ValueError('El PDF de demostración debe ser un prefijo parcial del PDF original')
        # Do not accept removed/reordered middle pages under the prefix-only contract.
        import pymupdf
        with pymupdf.open(pdf) as original, pymupdf.open(demo_pdf) as demo:
            for index in range(len(demo)):
                if (list(original[index].rect) != list(demo[index].rect) or
                        ' '.join(original[index].get_text().split()) != ' '.join(demo[index].get_text().split())):
                    raise ValueError(f'La página {index+1} del PDF demo no coincide con el original; revisar orden/contenido')
    # Version identity includes PDF and adapter; updated sources never replace
    # occurrences to which old quotation lists point.
    identity = f'{db_hash}:{info["sha256"]}:{ADAPTER_VERSION}'
    if demo_info:
        identity += f':demo:{demo_info["sha256"]}'
    version = hashlib.sha256(identity.encode()).hexdigest()
    manual_id = stable_id(source["code"], version)
    manual = {"id": manual_id, "code": source["code"], "title": source["title"],
              "manufacturer": source["manufacturer"], "source_version": version,
              "database_sha256": db_hash, "pdf_sha256": (demo_info or info)["sha256"],
              "pdf_page_count": info["page_count"],
              "pdf_path": f'{source["code"]}/{version}/{(demo_pdf or pdf).name}',
              "adapter_version": ADAPTER_VERSION, "is_current": True}
    if demo_info:
        manual['pdf_available_page_count'] = demo_info['page_count']
    for field in ["manual_class", "equipment_type", "model", "part_number", "document_code", "edition_revision"]:
        manual[field] = source.get(field)
    manual["part_number_applicable"] = source.get("part_number_applicable", True)
    manual["search_aliases"] = source.get("search_aliases", [])
    result = {"manual": manual, "sections": [], "section_pages": [],
              "part_occurrences": [], "supplementary": []}
    checks = []

    def check(name, ok, detail, severity="error"):
        checks.append({"name": name, "ok": bool(ok), "detail": detail, "severity": severity})

    def section(key, title, kind, source_row, parent_id=None):
        sid = stable_id(manual_id, key)
        result["sections"].append({"id": sid, "manual_id": manual_id,
            "parent_id": parent_id, "kind": kind, "title": title,
            "source_key": key, "sort_order": len(result["sections"]),
            "source_data": source_row})
        return sid

    def page(sid, physical, printed):
        record = {"section_id": sid, "pdf_page": physical,
                  "printed_label": printed}
        if record not in result["section_pages"]:
            result["section_pages"].append(record)

    def occurrence(row, sid, number, position, printed, unit, notes, source_row=None, classification=None):
        qty = parse_quantity(row["cantidad"])
        category = classification or classify(number, row["descripcion"])
        result["part_occurrences"].append({
            "id": stable_id(manual_id, "partes", row["id"]),
            "manual_id": manual_id, "section_id": sid,
            "source_id": str(row["id"]), "position": position,
            "part_number": number or "", "description": row["descripcion"] or "",
            "quantity_text": row["cantidad"], "quantity_numeric": qty,
            "unit": unit or "", "notes": notes or "",
            "pdf_page": row["pagina_pdf"], "printed_label": printed,
            "classification": category, "source_data": source_row if source_row is not None else row})

    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA query_only=ON")
        integrity = [r[0] for r in conn.execute("PRAGMA integrity_check")]
        check("sqlite_integrity", integrity == ["ok"], integrity)
        parts = rows(conn, "partes")
        repeated_sections = []
        if source["adapter"] == "bti":
            groups = rows(conn, "grupos_principales")
            index = rows(conn, "indice_subgrupos")
            group_map = {r["nombre"]: section(f'group:{r["id"]}', r["nombre"], "group", r)
                         for r in groups}
            index_map = defaultdict(list)
            title_map = defaultdict(list)
            for r in index:
                key = (r["grupo_principal"], r["subgrupo_titulo"], r["pagina_pdf"])
                sid = section(f'index:{r["id"]}', r["subgrupo_titulo"], "subgroup", r,
                              group_map.get(r["grupo_principal"]))
                index_map[key].append((sid, r))
                title_map[key[:2]].append(r["pagina_pdf"])
                page(sid, r["pagina_pdf"], r["pagina_manual"])
            matches = Counter()
            bad_links = []
            for r in parts:
                key = (r["grupo_principal"], r["subgrupo_titulo"], r["pagina_pdf"])
                candidates = index_map[key]
                if len(candidates) != 1:
                    bad_links.append(r["id"])
                    continue
                sid, _ = candidates[0]
                matches[key] += 1
                occurrence(r, sid, r["codigo_parte"], r["pos"], r["pagina_manual"],
                           r["unidad_medida"], r["nota"])
            check("unambiguous_section_links", not bad_links, bad_links)
            check("all_index_groups_exist", all(r["grupo_principal"] in group_map for r in index),
                  "Each index entry must belong to a known group")
            mismatches = [r["id"] for r in index if matches[
                (r["grupo_principal"], r["subgrupo_titulo"], r["pagina_pdf"])] != r["total_items"]]
            check("section_totals", not mismatches, mismatches)
            group_mismatches = [r["id"] for r in groups if
                sum(p["grupo_principal"] == r["nombre"] for p in parts) != r["total_partes"]]
            check("group_part_totals", not group_mismatches, group_mismatches)
            # Source metadata often counts distinct titles instead of page
            # entries. Preserve it, but do not use it as the canonical index.
            subgroup_metadata = [{"group": r["nombre"], "declared": r["total_subgrupos"],
                "index_entries": sum(i["grupo_principal"] == r["nombre"] for i in index),
                "distinct_titles": len({i["subgrupo_titulo"] for i in index
                                        if i["grupo_principal"] == r["nombre"]})}
                for r in groups if r["total_subgrupos"] != len({i["subgrupo_titulo"] for i in index
                                                       if i["grupo_principal"] == r["nombre"]})]
            check("distinct_title_metadata", not subgroup_metadata, subgroup_metadata, "warning")
            repeated_sections = [{"group": k[0], "title": k[1], "pages": v}
                                 for k, v in title_map.items() if len(v) > 1]
            source_counts = {"parts": len(parts), "groups": len(groups), "index_entries": len(index)}
        elif source["adapter"] in {"dana", "dana_converter"}:
            subgroups = rows(conn, "subgrupos")
            section_map = {r["id"]: section(f'subgroup:{r["id"]}', r["nombre_subgrupo"],
                                           "subgroup", r) for r in subgroups}
            links = Counter()
            bad_links, bad_pages, numeric_mismatches = [], [], []
            for r in parts:
                sid = section_map.get(r["id_subgrupo"])
                if sid is None:
                    bad_links.append(r["id"])
                    continue
                links[r["id_subgrupo"]] += 1
                occurrence(r, sid, r["numero_parte"], r["item"], r["pagina_subgrupo"],
                           "", "\n".join(x for x in [r["notas"], r["observaciones"]] if x))
                page(sid, r["pagina_pdf"], r["pagina_subgrupo"])
                if parse_quantity(r["cantidad"]) != parse_quantity(r["cantidad_num"]):
                    numeric_mismatches.append(r["id"])
            for r in subgroups:
                expected = {int(p.strip()) for p in r["paginas_pdf"].split(",")}
                actual = {p["pdf_page"] for p in result["part_occurrences"]
                          if p["section_id"] == section_map[r["id"]]}
                if expected != actual:
                    bad_pages.append(r["id"])
            check("unambiguous_section_links", not bad_links, bad_links)
            check("section_totals", all(links[r["id"]] == r["total_items"] for r in subgroups),
                  "Counts reconciled against subgrupos.total_items")
            check("declared_pages_match", not bad_pages, bad_pages)
            check("source_numeric_quantities_match", not numeric_mismatches, numeric_mismatches)
            if source["adapter"] == "dana":
                for table in ["manual_info", "recomendaciones_stock", "bridas_especificaciones"]:
                    for row in rows(conn, table):
                        key = str(row.get("id", row.get("campo")))
                        result["supplementary"].append({"id": stable_id(manual_id, table, key),
                            "manual_id": manual_id, "source_table": table,
                            "source_key": key, "source_data": row})
            else:
                supplementary_rows(conn, manual_id, stable_id, result, check)
            source_counts = {"parts": len(parts), "subgroups": len(subgroups)}
        elif source["adapter"] == "dana_component":
            source_counts = component_adapter(conn, parts, section, page, occurrence, check, result, info)
            supplementary_rows(conn, manual_id, stable_id, result, check)
        else:
            raise ValueError(f'Unsupported adapter: {source["adapter"]}')

    if source.get('metadata_file'):
        metadata_file = Path(source['metadata_file'])
        identification = read_identification(metadata_file)
        check('identification_matches_manifest', all(source.get(key) == value for key, value in identification.items()), identification)
        result['supplementary'].append({'id': stable_id(manual_id, 'metadata_txt', 'identification'),
            'manual_id': manual_id, 'source_table': 'metadata_txt', 'source_key': 'identification',
            'source_data': {'file': metadata_file.name, 'sha256': digest(metadata_file),
                            'identification': identification, 'original_text': metadata_text(metadata_file)}})
    check("all_source_rows_preserved", len(result["part_occurrences"]) == len(parts),
          {"source": len(parts), "normalized": len(result["part_occurrences"])})
    invalid_pages = [p["source_id"] for p in result["part_occurrences"]
                     if not isinstance(p["pdf_page"], int) or not 1 <= p["pdf_page"] <= info["page_count"]]
    check("pdf_page_bounds", not invalid_pages, invalid_pages)
    if demo_info:
        unavailable = sum(p['pdf_page'] > demo_info['page_count'] for p in result['part_occurrences'])
        check('demo_pdf_partial', False, {'available_pages': demo_info['page_count'],
              'catalog_pages': info['page_count'], 'references_without_pdf': unavailable}, 'warning')
    check("database_unchanged", digest(db) == db_hash, db_hash)
    categories = Counter(p["classification"] for p in result["part_occurrences"])
    audit = {"code": source["code"], "title": source["title"],
        "database_file": db.name, "database_bytes": db.stat().st_size,
        "database_sha256": db_hash, "pdf_file": pdf.name, "pdf": info,
        "source_counts": source_counts, "normalized_sections": len(result["sections"]),
        "classification_counts": dict(categories), "quantity_counts": dict(Counter(
            str(p["quantity_text"]) for p in result["part_occurrences"])),
        "repeated_section_titles": repeated_sections, "checks": checks,
        "exceptions": [{"source_id": p["source_id"], "part_number": p["part_number"],
            "description": p["description"], "classification": p["classification"],
            "quantity_text": p["quantity_text"], "pdf_page": p["pdf_page"]}
            for p in result["part_occurrences"] if p["classification"] != "part" or
            p["quantity_numeric"] is None or Decimal(p["quantity_numeric"]) <= 0]}
    if demo_info:
        audit['demo_pdf'] = {'file': demo_pdf.name, **demo_info}
    return result, audit


def sql_value(value):
    if value is None:
        return "NULL"
    if isinstance(value, list):
        return "ARRAY[" + ", ".join(sql_value(item) for item in value) + "]::text[]"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, dict):
        value = json.dumps(value, ensure_ascii=False)
    # Standard conforming strings is explicitly enabled in the generated SQL.
    return "'" + str(value).replace("'", "''") + "'"


def seed_sql(catalogs, batch_size=250):
    if batch_size < 1:
        raise ValueError('batch_size must be positive')
    statements = ["-- Private generated data. Apply after schema migrations.",
                  "BEGIN;", "SET LOCAL standard_conforming_strings = on;",
                  "-- Serialize catalog imports, including version activation.",
                  "SELECT pg_advisory_xact_lock(873620633);"]
    for catalog in catalogs:
        manual = catalog["manual"]
        statements.append("UPDATE public.manuals SET is_current = false WHERE code = " +
                          sql_value(manual["code"]) + " AND id <> " + sql_value(manual["id"]) + ";")
        for key, table in [("manual", "manuals"), ("sections", "sections"),
                           ("section_pages", "section_pages"),
                           ("part_occurrences", "part_occurrences"),
                           ("supplementary", "manual_supplementary_data")]:
            records = [catalog[key]] if key == "manual" else catalog[key]
            for offset in range(0, len(records), batch_size):
                batch = records[offset:offset + batch_size]
                keys = tuple(batch[0])
                if any(tuple(record) != keys for record in batch):
                    raise ValueError('Inconsistent record columns in SQL batch')
                columns = ", ".join('"' + c + '"' for c in keys)
                values = ",\n".join("(" + ", ".join(sql_value(record[key]) for key in keys) + ")"
                                      for record in batch)
                conflict = "ON CONFLICT DO NOTHING"
                if key == "manual":
                    metadata = ["title", "manufacturer", "manual_class", "equipment_type", "model", "part_number", "part_number_applicable", "document_code", "edition_revision", "search_aliases", "pdf_available_page_count"]
                    conflict = "ON CONFLICT (id) DO UPDATE SET is_current = true, " + ", ".join(f'"{field}" = excluded."{field}"' for field in metadata)
                statements.append(f"INSERT INTO public.{table} ({columns}) VALUES {values} {conflict};")
    statements.append("COMMIT;")
    return "\n".join(statements) + "\n"


def report_markdown(audits):
    lines = ["# Auditoría de fuentes", "", f"Adaptadores: {ADAPTER_VERSION}.", "",
        "Generado desde SQLite en modo lectura. No equivale a una auditoría visual completa de los PDF.",
        "Cantidades y datos originales se conservan. Las filas informativas no se eliminan.", ""]
    for audit in audits:
        lines += [f'## {audit["title"]}', "", f'- SQLite: {audit["database_file"]} ({audit["database_bytes"]:,} bytes).',
            f'- PDF: {audit["pdf_file"]}, {audit["pdf"]["page_count"]} páginas.',
            f'- Conteos de origen: {json.dumps(audit["source_counts"], ensure_ascii=False)}.',
            f'- Secciones normalizadas: {audit["normalized_sections"]}.',
            f'- Clasificación: {json.dumps(audit["classification_counts"], ensure_ascii=False)}.',
            f'- Grupos/títulos repetidos: {len(audit["repeated_section_titles"])}.', "", "### Comprobaciones", ""]
        for check in audit["checks"]:
            status = "OK" if check["ok"] else ("ADVERTENCIA" if check["severity"] == "warning" else "ERROR")
            lines.append(f'- {status}: {check["name"]}.')
            if not check["ok"]:
                lines.append(f'  Detalle: {json.dumps(check["detail"], ensure_ascii=False)}')
        lines += ["", "### Cantidades originales", ""]
        lines.extend(f'- {quantity!r}: {count} registros.' for quantity, count in audit["quantity_counts"].items())
        lines += ["", "### Subgrupos con títulos repetidos", "",
            "Se conservan por entrada de índice y página; no se fusionan por nombre.", ""]
        lines.extend(f'- {r["group"]} / {r["title"]}: páginas {", ".join(map(str, r["pages"]))}.'
                     for r in audit["repeated_section_titles"])
        lines += ["", f'Excepciones detalladas: {len(audit["exceptions"])} filas en el JSON de auditoría privado.', ""]
    lines += ["## Reglas aplicadas", "",
        "- `part`: código utilizable; no garantiza disponibilidad comercial.",
        "- `reference`: REF o NOTE; consulta, sin adición normal a listas.",
        "- `not_applicable`: Not Used On This Model; consulta informativa.",
        "- `not_sold_separately`: N.S.S./NSS; no cotizar como pieza individual.",
        "- `missing_part_number`: falta código; revisar referencia en PDF.",
        "- Cantidad vacía, AR o cero: pedir cantidad solicitada positiva; no modificar la fuente.",
        "- La clasificación automática está separada del contenido original y admite revisión posterior.", ""]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument("--sources", type=Path)
    inputs.add_argument("--dana-folder", type=Path, help="Discover paired DANA PDF/SQLite/TXT sources")
    parser.add_argument("--output", type=Path, default=Path("data/generated"))
    parser.add_argument("--report", type=Path, default=Path("docs/AUDITORIA_DATOS.md"))
    args = parser.parse_args()
    if args.dana_folder:
        sources, ignored = discover_sources(args.dana_folder)
        args.output.mkdir(parents=True, exist_ok=True)
        (args.output / "sources.json").write_text(json.dumps({'manuals': sources}, ensure_ascii=False, indent=2), encoding='utf-8')
        (args.output / "ignored-files.json").write_text(json.dumps(ignored, ensure_ascii=False, indent=2), encoding='utf-8')
    else:
        config = json.loads(args.sources.read_text(encoding="utf-8"))
        sources = config["manuals"]
    codes = [s["code"] for s in sources]
    if not codes or len(codes) != len(set(codes)):
        parser.error("At least one manual and unique codes are required")
    catalogs, audits = [], []
    for source in sources:
        catalog, audit = normalize(source)
        catalogs.append(catalog)
        audits.append(audit)
    args.output.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    (args.output / "audit.json").write_text(json.dumps(audits, ensure_ascii=False, indent=2), encoding="utf-8")
    args.report.write_text(report_markdown(audits), encoding="utf-8")
    failures = [(a["code"], c["name"]) for a in audits for c in a["checks"]
                if not c["ok"] and c["severity"] == "error"]
    if failures:
        # Avoid leaving a stale apparently valid seed after a failed audit.
        for filename in ["catalog.json", "seed.sql"]:
            (args.output / filename).unlink(missing_ok=True)
        raise SystemExit(f"Audit failed; seed not generated: {failures}")
    (args.output / "catalog.json").write_text(json.dumps(catalogs, ensure_ascii=False, indent=2), encoding="utf-8")
    (args.output / "seed.sql").write_text(seed_sql(catalogs), encoding="utf-8")
    print(f'Validated {sum(len(c["part_occurrences"]) for c in catalogs)} source rows; '
          f'{sum(len(c["sections"]) for c in catalogs)} sections. No cloud writes.')


if __name__ == "__main__":
    main()
