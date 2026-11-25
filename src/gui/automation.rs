//! Automação de UI para localização de controles em testes de QA.
//! Toda a lógica é no-op em release: sem ler variável de ambiente, sem tocar
//! em memória e sem log (AGENTS.md §14).

#[cfg(debug_assertions)]
use std::sync::OnceLock;

#[cfg(debug_assertions)]
fn automation_flag_enabled(debug_build: bool, value: Option<&std::ffi::OsStr>) -> bool {
    debug_build && value == Some(std::ffi::OsStr::new("1"))
}

/// Resolve uma única vez se a automação está habilitada. `OnceLock` evita
/// reler o ambiente a cada frame e isola testes concorrentes de `env` global.
#[cfg(debug_assertions)]
fn enabled_once() -> bool {
    static ENABLED: OnceLock<bool> = OnceLock::new();
    *ENABLED.get_or_init(|| {
        automation_flag_enabled(
            cfg!(debug_assertions),
            std::env::var_os("DFIR_UI_AUTOMATION").as_deref(),
        )
    })
}

/// Habilitação estrita: somente `debug_assertions` + `DFIR_UI_AUTOMATION=1`.
/// Em release o ramo nem compila a leitura de env.
#[inline]
#[cfg(debug_assertions)]
pub(crate) fn enabled() -> bool {
    enabled_once()
}

/// Decisão pura de emissão: emite somente quando o retângulo físico mudou.
#[cfg(debug_assertions)]
fn should_emit(previous: Option<PhysicalRect>, current: PhysicalRect) -> bool {
    previous != Some(current)
}

/// Retângulo físico (pixels) derivado de um `egui::Rect` em pontos lógicos.
#[cfg(debug_assertions)]
#[derive(Debug, Clone, Copy, PartialEq)]
struct PhysicalRect {
    x: f32,
    y: f32,
    width: f32,
    height: f32,
}

/// Conversão point -> physical px com a escala da tela.
#[cfg(debug_assertions)]
fn to_physical(rect: egui::Rect, scale: f32) -> PhysicalRect {
    PhysicalRect {
        x: rect.min.x * scale,
        y: rect.min.y * scale,
        width: rect.width() * scale,
        height: rect.height() * scale,
    }
}

#[cfg(debug_assertions)]
fn last_rect_id(control: &str) -> egui::Id {
    egui::Id::unique(("dfir-ui-automation-last-rect", control))
}

/// Registra `native UI automation control` somente quando o retângulo físico
/// do controle muda. Campos: id estático do controle, x/y/width/height em
/// pixels físicos, scale e unit. Nunca registra nome de evidência, texto de
/// evento, input do operador ou path (AGENTS.md §14).
#[cfg(debug_assertions)]
pub(crate) fn trace_control(ui: &egui::Ui, control: &'static str, response: &egui::Response) {
    if !enabled() {
        return;
    }
    let scale = ui.ctx().pixels_per_point();
    let current = to_physical(response.rect, scale);
    let id = last_rect_id(control);
    let emit = ui.ctx().memory_mut(|memory| {
        let previous = memory.data.get_temp::<PhysicalRect>(id);
        let emit = should_emit(previous, current);
        if emit {
            memory.data.insert_temp(id, current);
        }
        emit
    });
    if emit {
        tracing::info!(
            control,
            x = current.x,
            y = current.y,
            width = current.width,
            height = current.height,
            scale,
            unit = "physical_px",
            "native UI automation control"
        );
    }
}

/// Release não lê ambiente, não consulta memória e não emite log.
#[cfg(not(debug_assertions))]
pub(crate) fn trace_control(_ui: &egui::Ui, _control: &'static str, _response: &egui::Response) {}

#[cfg(all(test, debug_assertions))]
mod tests {
    use super::*;

    #[test]
    fn enabling_requires_debug_build_and_explicit_flag() {
        assert!(automation_flag_enabled(
            true,
            Some(std::ffi::OsStr::new("1"))
        ));
        for value in [None, Some("0"), Some("true"), Some("01")] {
            assert!(!automation_flag_enabled(
                true,
                value.map(std::ffi::OsStr::new)
            ));
        }
        assert!(!automation_flag_enabled(
            false,
            Some(std::ffi::OsStr::new("1"))
        ));
    }

    #[test]
    fn point_to_physical_conversion_applies_scale() {
        let rect = egui::Rect::from_min_size(egui::pos2(10.0, 20.0), egui::vec2(100.0, 40.0));
        let physical = to_physical(rect, 2.0);
        assert_eq!(
            physical,
            PhysicalRect {
                x: 20.0,
                y: 40.0,
                width: 200.0,
                height: 80.0,
            }
        );
        let unscaled = to_physical(rect, 1.0);
        assert_eq!(unscaled.x, 10.0);
        assert_eq!(unscaled.width, 100.0);
    }

    #[test]
    fn emission_happens_only_when_the_physical_rect_changes() {
        let first = PhysicalRect {
            x: 1.0,
            y: 2.0,
            width: 3.0,
            height: 4.0,
        };
        assert!(should_emit(None, first));
        assert!(!should_emit(Some(first), first));
        let moved = PhysicalRect { x: 9.0, ..first };
        assert!(should_emit(Some(first), moved));
        let resized = PhysicalRect {
            width: 30.0,
            ..first
        };
        assert!(should_emit(Some(first), resized));
    }

    #[test]
    fn trace_control_is_safe_in_a_real_harness_frame() {
        if std::env::var_os("DFIR_UI_AUTOMATION").as_deref() != Some(std::ffi::OsStr::new("1")) {
            assert!(!enabled());
        }
        let _harness = egui_kittest::Harness::new_ui(|ui| {
            ui.ctx().set_pixels_per_point(2.0);
            let response = ui.button("controle sintético");
            trace_control(ui, "timeline_filter_apply", &response);
        });
    }
}
