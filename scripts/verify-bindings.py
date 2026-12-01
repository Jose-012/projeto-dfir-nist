#!/usr/bin/env python3
"""Verifica a estrutura ResponsePlan nos bindings Specta já gerados.

Não executa o gerador nem altera bindings. Uso:

    python3 scripts/verify-bindings.py
    python3 scripts/verify-bindings.py caminho/para/bindings.ts
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BINDINGS = ROOT / "apps/lume-workbench/src/lib/bindings.ts"
EXPECTED_COMMAND = (
    'responsePlan: (request: ResponsePlanRequest, options?: InvokeOptions) => '
    '__TAURI_INVOKE<ResponsePlanDto_Serialize>("response_plan", { request }, options),'
)
EXPECTED_UNIONS = {
    "ResponsePlanDto": "ResponsePlanDto_Serialize | ResponsePlanDto_Deserialize",
    "ResponsePlanItemDto": "ResponsePlanItemDto_Serialize | ResponsePlanItemDto_Deserialize",
}
RESPONSE_PLAN_ITEM_FIELDS = {
    "id": "string",
    "domain": "string",
    "domain_label": "string",
    "priority": "string",
    "phase": "string",
    "effort": "string",
    "cost_class": "string",
    "support_kind": "string",
    "title": "string",
    "rationale": "string",
    "precondition": "string",
    "postcondition": "string",
    "verification": "string",
    "framework_reference": "string | null",
    "regulatory_reference": "string | null",
    "source": "string | null",
    "confidence": "string | null",
    "finding_ids": "string[]",
    "nist_subcategory_ids": "string[]",
    "depends_on": "string[]",
}
OPTIONAL_ON_DESERIALIZE = {"framework_reference", "regulatory_reference", "source", "confidence"}
RESPONSE_PLAN_ITEM_DESERIALIZE_FIELDS = {
    (f"{name}?" if name in OPTIONAL_ON_DESERIALIZE else name): field_type
    for name, field_type in RESPONSE_PLAN_ITEM_FIELDS.items()
}
EXPECTED_TYPES = {
    "ResponsePlanCoverageDto": {
        "domain": "string",
        "label": "string",
        "items": "number",
        "general_items": "number",
    },
    "ResponsePlanDto_Deserialize": {
        "incident_id": "string",
        "items": "ResponsePlanItemDto_Deserialize[]",
        "coverage": "ResponsePlanCoverageDto[]",
    },
    "ResponsePlanDto_Serialize": {
        "incident_id": "string",
        "items": "ResponsePlanItemDto_Serialize[]",
        "coverage": "ResponsePlanCoverageDto[]",
    },
    "ResponsePlanItemDto_Deserialize": RESPONSE_PLAN_ITEM_DESERIALIZE_FIELDS,
    "ResponsePlanItemDto_Serialize": RESPONSE_PLAN_ITEM_FIELDS,
    "ResponsePlanRequest": {"incident_id": "string"},
}


def normalized(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def parse_object_type(source: str, name: str) -> dict[str, str]:
    declarations = list(re.finditer(rf"(?m)^export type {re.escape(name)} = \{{", source))
    if len(declarations) != 1:
        raise ValueError(f"{name}: esperada uma declaração de objeto, encontradas {len(declarations)}")
    start = declarations[0].end()
    end = source.find("\n};", start)
    if end < 0:
        raise ValueError(f"{name}: declaração sem fechamento de objeto")
    body = source[start:end]
    if "{" in body or "}" in body:
        raise ValueError(f"{name}: objeto aninhado não pertence a este DTO plano")
    fields: dict[str, str] = {}
    for raw_line in body.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        match = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)(\??):\s*(.+),", line)
        if not match:
            raise ValueError(f"{name}: linha fora da estrutura de campo Specta: {line[:80]}")
        field = match.group(1) + match.group(2)
        if field in fields:
            raise ValueError(f"{name}: campo duplicado {field}")
        fields[field] = normalized(match.group(3))
    return fields


def parse_union_type(source: str, name: str) -> str:
    declarations = list(re.finditer(rf"(?m)^export type {re.escape(name)} = ([^;]+);", source))
    if len(declarations) != 1:
        raise ValueError(f"{name}: esperada uma declaração de união, encontradas {len(declarations)}")
    return normalized(declarations[0].group(1))


def verify(source: str) -> list[str]:
    problems: list[str] = []
    commands = re.search(r"(?ms)^export const commands = \{(.*?)^\};", source)
    if not commands:
        problems.append("commands: bloco exportado ausente ou malformado")
    else:
        body = normalized(commands.group(1))
        if body.count("responsePlan:") != 1 or EXPECTED_COMMAND not in body:
            problems.append("commands.responsePlan: assinatura, IPC, request ou retorno divergente")
    for name, expected in EXPECTED_UNIONS.items():
        try:
            actual = parse_union_type(source, name)
        except ValueError as error:
            problems.append(str(error))
            continue
        if actual != expected:
            problems.append(f"{name}: união divergente ({actual})")
    for name, expected in EXPECTED_TYPES.items():
        try:
            actual = parse_object_type(source, name)
        except ValueError as error:
            problems.append(str(error))
            continue
        if actual != expected:
            missing = sorted(set(expected) - set(actual))
            extra = sorted(set(actual) - set(expected))
            wrong = sorted(key for key in set(actual) & set(expected) if actual[key] != expected[key])
            detail = []
            if missing:
                detail.append(f"ausentes={','.join(missing)}")
            if extra:
                detail.append(f"extras={','.join(extra)}")
            if wrong:
                detail.append(f"tipos divergentes={','.join(wrong)}")
            problems.append(f"{name}: estrutura divergente ({'; '.join(detail)})")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("bindings", nargs="?", type=Path, default=DEFAULT_BINDINGS)
    args = parser.parse_args()
    try:
        source = args.bindings.read_text(encoding="utf-8")
    except OSError as error:
        print(f"[FAIL] não foi possível ler {args.bindings}: {error}", file=sys.stderr)
        return 2
    problems = verify(source)
    for problem in problems:
        print(f"[FAIL] {problem}")
    if problems:
        print(f"ResponsePlan bindings: {len(problems)} problema(s) em {args.bindings}")
        return 1
    print("[PASS] commands.responsePlan -> response_plan(ResponsePlanRequest): ResponsePlanDto_Serialize")
    for name in EXPECTED_UNIONS:
        print(f"[PASS] {name}: união Serialize | Deserialize canônica")
    for name, fields in EXPECTED_TYPES.items():
        print(f"[PASS] {name}: {len(fields)} campo(s) com tipos canônicos")
    print(f"ResponsePlan bindings: estrutura válida em {args.bindings}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
