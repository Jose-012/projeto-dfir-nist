"""Parsing estrito de linhas JSONL de automação da UI nativa (QA tooling).

Toda entrada é não confiável (AGENTS.md §6). Este módulo só extrai o centro
físico de um controle quando a linha corresponde exatamente ao contrato
expectado; qualquer desvio devolve ``None`` sem registrar nada.
"""

from __future__ import annotations

import json
import math

MESSAGE = "native UI automation control"
UNIT = "physical_px"
_RECT_FIELDS = ("x", "y", "width", "height")


def _finite_number(value: object) -> float | None:
    """Aceita apenas int/float finite; rejeita bool, str, None e NaN/Inf."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    if not math.isfinite(number):
        return None
    return number


def control_rect_from_line(line: str, control: str) -> tuple[float, float, float, float] | None:
    """Devolve ``(x, y, width, height)`` do controle, ou ``None``.

    Só aceita a linha quando o objeto raiz contém ``fields`` objeto com
    ``message == "native UI automation control"``, ``control`` exatamente
    igual ao pedido e ``unit == "physical_px"``, além de ``x``/``y``/
    ``width``/``height`` numéricos finitos (bool rejeitado) com
    ``width``/``height`` > 0. Nenhum outro campo é lido, registrado ou
    devolvido.
    """
    try:
        root = json.loads(line)
    except (json.JSONDecodeError, TypeError, ValueError):
        return None
    if not isinstance(root, dict):
        return None
    fields = root.get("fields")
    if not isinstance(fields, dict):
        return None
    if fields.get("message") != MESSAGE:
        return None
    if fields.get("control") != control:
        return None
    if fields.get("unit") != UNIT:
        return None

    values: list[float] = []
    for name in _RECT_FIELDS:
        number = _finite_number(fields.get(name))
        if number is None:
            return None
        values.append(number)
    x, y, width, height = values
    if width <= 0 or height <= 0:
        return None
    return (x, y, width, height)


def control_center_from_line(line: str, control: str) -> tuple[float, float] | None:
    """Devolve o centro ``(cx, cy)`` do controle nomeado, ou ``None``."""
    rect = control_rect_from_line(line, control)
    if rect is None:
        return None
    x, y, width, height = rect
    return (x + width / 2, y + height / 2)


def rect_is_visible(
    rect: tuple[float, float, float, float], client_size: tuple[int, int]
) -> bool:
    """Exige o retângulo inteiro dentro da área do cliente, sem margem oculta."""
    x, y, width, height = rect
    client_width, client_height = client_size
    return (
        x >= 0
        and y >= 0
        and x + width <= client_width
        and y + height <= client_height
    )
