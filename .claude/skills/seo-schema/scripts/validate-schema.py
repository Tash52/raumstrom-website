#!/usr/bin/env python3
"""Manual JSON-LD check for built HTML files (RAUMSTROM copy).

Adapted from hooks/validate-schema.py of AgriciDaniel/claude-seo @ 468ed5b
(MIT, see ../LICENSE.txt and ../QUELLE.md). The upstream file is a Claude Code
PostToolUse hook; this copy is a plain command-line script and must NOT be
registered as a hook.

Usage (from the project root, after `npm run build:staging`):

    python3 -I .claude/skills/seo-schema/scripts/validate-schema.py dist
    python3 -I .claude/skills/seo-schema/scripts/validate-schema.py dist/index.html

Arguments are .html/.htm files or directories (searched recursively).
Standard library only, no network, read-only. Output on stdout.

Exit codes: 0 = no findings, 1 = warnings only, 2 = critical findings
(placeholder text, deprecated/retired type, invalid JSON).
"""

import json
import os
import re
import sys
from typing import Any, List

BRACKET_PLACEHOLDERS = (
    "[[PLATZHALTER",  # project placeholder syntax
    "«",  # «…» notation from the SKILL.md templates
    "[Business Name]",
    "[City]",
    "[State]",
    "[Phone]",
    "[Address]",
    "[Your",
    "[INSERT",
    "[URL]",
    "[Email]",
)
BARE_PLACEHOLDER_RE = re.compile(r"\bREPLACE(?:_[A-Z]+)*\b")

# Match every <script ...>...</script> pair, then filter on the type attribute.
# The attribute group consumes quoted values atomically so an embedded ">"
# does not end the tag early, and its fallback class excludes both quote
# characters to avoid exponential backtracking.
_ATTRS_RE = r'(?:"[^"]*"|\'[^\']*\'|[^"\'>])*'
SCRIPT_TAG_RE = re.compile(
    r"<script\b(" + _ATTRS_RE + r")>(.*?)</script\s*>", re.DOTALL | re.IGNORECASE
)
LD_JSON_TYPE_RE = re.compile(
    r"""(?:^|\s)type\s*=\s*"""
    r"""(?:"application/ld\+json"|'application/ld\+json'|application/ld\+json(?=\s|$))""",
    re.IGNORECASE,
)

# Server-side template markers are never valid JSON; skip them instead of
# reporting invalid JSON. (Built Astro HTML should not contain any.)
SERVER_TEMPLATE_RE = re.compile(
    r"""^(?:
        <\?(?:php\b|=)            # <?php ... ?> / <?= ... ?>
      | <%                        # EJS / ERB
    )""",
    re.VERBOSE,
)

SCHEMA_ORG_CONTEXTS = frozenset(
    {"https://schema.org", "http://schema.org", "https://schema.org/", "http://schema.org/"}
)

HTML_EXTENSIONS = (".html", ".htm")
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MiB


def _configure_utf8() -> None:
    """Keep diagnostics printable on legacy console encodings."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure:
            reconfigure(encoding="utf-8", errors="replace")


def _extract_ld_json_blocks(content: str) -> List[str]:
    """Return the bodies of every ``<script type="application/ld+json">`` block."""
    blocks = []
    for attributes, body in SCRIPT_TAG_RE.findall(content):
        if LD_JSON_TYPE_RE.search(attributes):
            blocks.append(body)
    return blocks


def _is_schema_org_context(value: Any) -> bool:
    """Accept the schema.org context in its string, list and object forms."""
    if isinstance(value, str):
        return value in SCHEMA_ORG_CONTEXTS
    if isinstance(value, list):
        return any(_is_schema_org_context(item) for item in value)
    if isinstance(value, dict):
        return _is_schema_org_context(value.get("@vocab"))
    return False


def validate_jsonld(content: str) -> List[str]:
    """Validate JSON-LD blocks in HTML content."""
    errors = []
    blocks = _extract_ld_json_blocks(content)

    for i, block in enumerate(blocks, 1):
        block = block.strip()
        if SERVER_TEMPLATE_RE.match(block):
            continue
        try:
            data = json.loads(block)
        except json.JSONDecodeError as e:
            errors.append(f"Block {i}: Invalid JSON; {e}")
            continue

        if isinstance(data, list):
            for item in data:
                if isinstance(item, dict):
                    errors.extend(_validate_schema_object(item, i))
                else:
                    errors.append(f"Block {i}: JSON-LD list members must be objects")
        elif isinstance(data, dict):
            errors.extend(_validate_schema_object(data, i))
        else:
            errors.append(f"Block {i}: JSON-LD root must be an object or list")

    return errors


def _validate_schema_object(
    obj: dict, block_num: int, *, inherited_context: bool = False
) -> List[str]:
    """Validate one schema node, including members of a top-level ``@graph``."""
    errors = []
    prefix = f"Block {block_num}"

    if "@context" not in obj and not inherited_context:
        errors.append(f"{prefix}: Missing @context")
    elif "@context" in obj and not _is_schema_org_context(obj["@context"]):
        errors.append(f"{prefix}: @context should be 'https://schema.org'")

    graph = obj.get("@graph")
    has_graph = isinstance(graph, (dict, list))

    # A graph container does not need its own @type. Its object members do.
    if "@type" not in obj and not has_graph:
        errors.append(f"{prefix}: Missing @type")

    placeholder_scope = {key: value for key, value in obj.items() if key != "@graph"}
    text = json.dumps(placeholder_scope, ensure_ascii=False)
    for p in BRACKET_PLACEHOLDERS:
        if p.lower() in text.lower():
            errors.append(f"{prefix}: Contains placeholder text: {p}")
    for placeholder in BARE_PLACEHOLDER_RE.findall(text):
        errors.append(f"{prefix}: Contains placeholder text: {placeholder}")

    raw_schema_type = obj.get("@type")
    schema_types = raw_schema_type if isinstance(raw_schema_type, list) else [raw_schema_type]
    if "@type" in obj and (
        not schema_types
        or any(not isinstance(t, str) or not t.strip() for t in schema_types)
    ):
        errors.append(
            f"{prefix}: @type must be a non-empty string or a non-empty list of non-empty strings"
        )
    schema_types = list(
        dict.fromkeys(t for t in schema_types if isinstance(t, str) and t.strip())
    )
    deprecated = {
        "HowTo": "deprecated September 2023",
        "SpecialAnnouncement": "deprecated July 31, 2025",
        "CourseInfo": "retired June 2025",
        "EstimatedSalary": "retired June 2025",
        "LearningVideo": "retired June 2025",
        "ClaimReview": "retired June 2025; fact-check rich results discontinued",
        "VehicleListing": "retired June 2025; vehicle listing structured data discontinued",
    }
    for schema_type in schema_types:
        if schema_type in deprecated:
            errors.append(f"{prefix}: @type '{schema_type}' is {deprecated[schema_type]}")
    # FAQPage is intentionally not flagged: valid Schema.org type, only the
    # Google rich result was retired.

    if "@graph" in obj:
        if not has_graph:
            errors.append(f"{prefix}: @graph must be an object or list")
        else:
            context_is_inherited = inherited_context or "@context" in obj
            members = [graph] if isinstance(graph, dict) else graph
            for index, item in enumerate(members, 1):
                if not isinstance(item, dict):
                    errors.append(f"{prefix}: @graph member {index} must be an object")
                    continue
                errors.extend(
                    _validate_schema_object(
                        item, block_num, inherited_context=context_is_inherited
                    )
                )

    return errors


def _collect_files(args: List[str]) -> List[str]:
    files = []
    for arg in args:
        if os.path.isdir(arg):
            for root, dirs, names in os.walk(arg, followlinks=False):
                dirs.sort()
                for name in sorted(names):
                    if name.lower().endswith(HTML_EXTENSIONS):
                        files.append(os.path.join(root, name))
        elif os.path.isfile(arg) and arg.lower().endswith(HTML_EXTENSIONS):
            files.append(arg)
        else:
            print(f"skip (not an .html file or directory): {arg}")
    return files


def main() -> int:
    _configure_utf8()
    if len(sys.argv) < 2:
        print(__doc__)
        return 2

    critical_keywords = ("placeholder", "deprecated", "retired", "invalid json")
    files = _collect_files(sys.argv[1:])
    n_blocks = n_critical = n_warn = 0

    for path in files:
        try:
            if os.path.getsize(path) > MAX_FILE_BYTES:
                print(f"skip (> 10 MiB): {path}")
                continue
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
        except OSError as e:
            print(f"skip (unreadable: {e}): {path}")
            continue

        n_blocks += len(_extract_ld_json_blocks(content))
        for e in validate_jsonld(content):
            if any(kw in e.lower() for kw in critical_keywords):
                n_critical += 1
                print(f"CRITICAL {path}: {e}")
            else:
                n_warn += 1
                print(f"WARNING  {path}: {e}")

    print(
        f"{len(files)} file(s), {n_blocks} JSON-LD block(s), "
        f"{n_critical} critical, {n_warn} warning(s)"
    )
    if n_critical:
        return 2
    return 1 if n_warn else 0


if __name__ == "__main__":
    sys.exit(main())
