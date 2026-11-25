"""Testes unittest (stdlib) para scripts/ui_automation.py."""

from __future__ import annotations

import json
import unittest

from ui_automation import (
    control_center_from_line,
    control_rect_from_line,
    rect_is_visible,
)

CONTROL = "timeline"


def _line(**fields: object) -> str:
    base = {
        "message": "native UI automation control",
        "control": CONTROL,
        "unit": "physical_px",
        "x": 10,
        "y": 20,
        "width": 100,
        "height": 40,
    }
    base.update(fields)
    return json.dumps({"fields": base})


class AcceptTests(unittest.TestCase):
    def test_integral_rect_center(self) -> None:
        self.assertEqual(
            control_center_from_line(_line(), CONTROL), (10 + 100 / 2, 20 + 40 / 2)
        )

    def test_decimal_rect_center(self) -> None:
        line = _line(x=1.5, y=2.25, width=10.5, height=4.5)
        self.assertEqual(
            control_center_from_line(line, CONTROL),
            (1.5 + 10.5 / 2, 2.25 + 4.5 / 2),
        )
        self.assertEqual(control_rect_from_line(line, CONTROL), (1.5, 2.25, 10.5, 4.5))

    def test_extra_sensitive_fields_do_not_influence_return(self) -> None:
        line = _line(
            evidence_name="caso_secreto.evtx",
            token="token-ficticio-123",
            event_content="conteudo ficticio de evento",
        )
        result = control_center_from_line(line, CONTROL)
        self.assertEqual(result, (60.0, 40.0))
        # O retorno é apenas a tupla do centro: nenhum outro campo aparece.
        self.assertIsInstance(result, tuple)
        self.assertEqual(len(result), 2)
        self.assertNotIn("caso_secreto", repr(result))
        self.assertNotIn("token-ficticio", repr(result))
        self.assertNotIn("conteudo ficticio", repr(result))


class RejectTests(unittest.TestCase):
    def test_invalid_json(self) -> None:
        self.assertIsNone(control_center_from_line("não é json", CONTROL))
        self.assertIsNone(control_center_from_line("{truncated", CONTROL))

    def test_non_object_root(self) -> None:
        self.assertIsNone(control_center_from_line("[1,2]", CONTROL))
        self.assertIsNone(control_center_from_line('"texto"', CONTROL))

    def test_missing_fields_object(self) -> None:
        self.assertIsNone(control_center_from_line(json.dumps({"message": "x"}), CONTROL))
        self.assertIsNone(control_center_from_line(json.dumps({"fields": [1]}), CONTROL))

    def test_wrong_message(self) -> None:
        self.assertIsNone(control_center_from_line(_line(message="outra mensagem"), CONTROL))

    def test_wrong_control(self) -> None:
        self.assertIsNone(control_center_from_line(_line(control="outro"), CONTROL))
        self.assertIsNone(control_center_from_line(_line(), "outro_controle"))

    def test_wrong_unit(self) -> None:
        self.assertIsNone(control_center_from_line(_line(unit="logical_px"), CONTROL))

    def test_missing_rect_fields(self) -> None:
        for missing in ("x", "y", "width", "height"):
            fields = {
                "message": "native UI automation control",
                "control": CONTROL,
                "unit": "physical_px",
                "x": 1,
                "y": 2,
                "width": 3,
                "height": 4,
            }
            del fields[missing]
            self.assertIsNone(
                control_center_from_line(json.dumps({"fields": fields}), CONTROL),
                f"campo ausente {missing} deveria rejeitar",
            )

    def test_string_and_bool_values(self) -> None:
        self.assertIsNone(control_center_from_line(_line(x="10"), CONTROL))
        self.assertIsNone(control_center_from_line(_line(width=True), CONTROL))
        self.assertIsNone(control_center_from_line(_line(y=None), CONTROL))

    def test_nan_and_infinity(self) -> None:
        # json.dumps serializaria NaN como string; use texto JSON bruto para
        # exercitar os literais NaN/Infinity que json.loads aceita por padrão.
        for bad in ("NaN", "Infinity", "-Infinity"):
            line = (
                '{"fields": {"message": "native UI automation control", '
                f'"control": "{CONTROL}", "unit": "physical_px", '
                f'"x": {bad}, "y": 2, "width": 3, "height": 4}}'
            )
            self.assertIsNone(control_center_from_line(line, CONTROL), f"{bad} deve rejeitar")

    def test_zero_and_negative_dimensions(self) -> None:
        self.assertIsNone(control_center_from_line(_line(width=0), CONTROL))
        self.assertIsNone(control_center_from_line(_line(height=0), CONTROL))
        self.assertIsNone(control_center_from_line(_line(width=-5), CONTROL))
        self.assertIsNone(control_center_from_line(_line(height=-0.1), CONTROL))


class VisibilityTests(unittest.TestCase):
    def test_fully_visible_rect(self) -> None:
        self.assertTrue(rect_is_visible((10.0, 20.0, 100.0, 30.0), (1280, 820)))

    def test_partially_or_fully_offscreen_rects(self) -> None:
        for rect in [
            (-0.1, 20.0, 100.0, 30.0),
            (10.0, -0.1, 100.0, 30.0),
            (1200.0, 20.0, 100.0, 30.0),
            (10.0, 800.0, 100.0, 30.0),
            (10.0, 1600.0, 100.0, 30.0),
        ]:
            with self.subTest(rect=rect):
                self.assertFalse(rect_is_visible(rect, (1280, 820)))


if __name__ == "__main__":
    unittest.main()
