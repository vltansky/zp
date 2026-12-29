"""Summarize local research without inferring entrances from metadata."""

import csv
import json
import sys
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
from audit import external
from archives import describe

root = external(Path(sys.argv[1]))
with (root / "review.csv").open() as f:
    rows = list(csv.DictReader(f))
with (root / "street.csv").open() as f:
    observations = list(csv.DictReader(f))
summary = json.loads((root / "summary.json").read_text())


def link(value):
    if urlsplit(value).scheme not in ("http", "https"):
        return escape(value)
    return '<a href="' + escape(value) + '">source</a>'


def render(row):
    key = row["key"]
    caches = sorted((root / "references").glob("*-" + key + ".json"))
    archive = []
    for file in caches:
        data = json.loads(file.read_text())
        archive.append(
            escape(file.stem) + " " + escape(describe(data))
        )
    findings = []
    for item in observations:
        if item["key"] not in (key + "A", key + "B"):
            continue
        fields = [
            item[name]
            for name in item
            if name not in ("url", "second_source") and item[name]
        ]
        findings.append(
            " · ".join(
                [
                    escape(" / ".join(fields)),
                    link(item["url"]),
                    link(item["second_source"]),
                ]
            )
        )
    return (
        "<tr>"
        + "".join(
            "<td>" + cell + "</td>"
            for cell in [
                escape(row["address"] + " / " + row["way"]),
                escape(row["entries_A"] + " + " + row["entries_B"])
                if row["entries_A"]
                else "unknown",
                escape(row["review"]),
                escape(row["balconies"] + " / " + row.get("enclosed", "?")),
                "<br>".join(archive) or "unchecked",
                "<br>".join(findings) or "unknown",
            ]
        )
        + "</tr>"
    )


html = """<!doctype html><meta charset="utf-8"><title>ZP residential review</title>
<style>body{font:16px/1.5 system-ui;margin:3vw;color:#223c39}table{border-collapse:collapse}td,th{vertical-align:top;text-align:left;padding:10px;border-bottom:1px solid #ccc}</style>
<h1>Residential entrance review</h1>"""
html += f"<p>{len(rows)} blocks · {int(summary['both'])} with entries on both sides · {escape(summary['revision'][:10])}</p>"
html += "<p>Generated counts and aerial triage only. Archive numbers are nearby records. Street verdicts are reviewer annotations.</p>"
html += "<table><tr><th>Address / way</th><th>A + B</th><th>Triage</th><th>Balcony calls / enclosed</th><th>Metadata</th><th>Street notes</th></tr>"
html += (
    "".join(
        render(r)
        for r in sorted(
            rows,
            key=lambda r: not (int(r["entries_A"] or 0) and int(r["entries_B"] or 0)),
        )
    )
    + "</table>"
)
with (root / "report.html").open("x") as f:
    f.write(html)
