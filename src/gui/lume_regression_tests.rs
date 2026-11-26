use super::{Backend, DfirApp, Screen};
use egui_kittest::kittest::Queryable;

#[test]
fn rail_animates_instead_of_jumping_before_after() {
    let (backend, _commands) = Backend::for_test();
    let app = DfirApp::new(backend);
    let mut harness = crate::gui::test_harness::builder()
        .with_size(egui::vec2(1280.0, 900.0))
        .with_step_dt(1.0 / 60.0)
        .with_context_setup(crate::gui::fonts::apply)
        .build_ui_state(|ui, app: &mut DfirApp| app.main_panels(ui), app);
    harness.step();
    let expanded = harness.get_by_label("Incidentes").rect().width();
    harness.get_by_label("Recolher menu").click();

    let mut widths = Vec::new();
    for _ in 0..20 {
        harness.step();
        widths.push(harness.get_by_label("Incidentes").rect().width());
    }
    assert!(
        widths
            .iter()
            .any(|width| *width < expanded - 1.0 && *width > 65.0),
        "a mudança precisa ter larguras intermediárias: expanded={expanded}, widths={widths:?}"
    );
    assert!(widths.last().is_some_and(|width| *width < expanded * 0.6));
}

#[test]
fn compact_preferences_has_stable_name_before_after() {
    let (backend, _commands) = Backend::for_test();
    let app = DfirApp::new(backend);
    let mut harness = crate::gui::test_harness::builder()
        .with_size(egui::vec2(960.0, 600.0))
        .build_ui_state(|ui, app: &mut DfirApp| app.navigation(ui), app);
    harness.step();
    let preferences = harness.get_by_label("Preferências");
    assert!(preferences.rect().width() <= 64.0);
    assert!(!harness.output().shapes.iter().any(|clipped| {
        matches!(&clipped.shape, egui::Shape::Text(text) if text.galley.text() == "Prefs")
    }));
}

#[test]
fn screen_change_does_not_fade_from_blank_before_after() {
    let (backend, _commands) = Backend::for_test();
    let mut app = DfirApp::new(backend);
    let context = egui::Context::default();

    let initial = app.update_screen_reveal(&context);
    assert_eq!(initial.progress, 1.0);
    assert!(!initial.active);

    app.screen = Screen::Incidents;
    let changed = app.update_screen_reveal(&context);
    assert_eq!(changed.progress, 1.0, "a nova tela não pode começar vazia");
    assert!(!changed.active, "a troca não pode agendar fade");
}

#[test]
fn saved_notice_expires_before_after() {
    let (backend, _commands) = Backend::for_test();
    let mut app = DfirApp::new(backend);
    app.preference_draft = Some(app.preferences.clone());
    let mut harness = crate::gui::test_harness::builder()
        .with_step_dt(1.0 / 60.0)
        .with_size(egui::vec2(1280.0, 900.0))
        .build_ui_state(
            |ui, app: &mut DfirApp| {
                app.main_panels(ui);
                app.preferences_window(ui.ctx());
            },
            app,
        );
    harness.step();
    harness.get_by_label("Salvar preferências").click();
    harness.run_steps(2);
    harness.get_by_label("Preferências aplicadas nesta sessão.");
    harness.run_steps(6 * 60);
    assert!(
        harness
            .query_by_label("Preferências aplicadas nesta sessão.")
            .is_none(),
        "o aviso deve desaparecer ao atingir 6 s"
    );
    assert!(harness.state().preference_notice.is_none());
}
