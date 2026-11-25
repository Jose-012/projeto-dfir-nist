//! Tipografia embutida da interface nativa.
//!
//! IBM Plex Sans Regular substitui Ubuntu Light como primeira escolha
//! proporcional. Os fallbacks padrão permanecem para símbolos e emoji, e a
//! família monospace não muda. Nenhuma fonte do host é consultada.

pub(crate) const PRIMARY_FONT_NAME: &str = "IBM Plex Sans";

pub(crate) fn definitions() -> egui::FontDefinitions {
    let mut definitions = egui::FontDefinitions::default();
    definitions.font_data.insert(
        PRIMARY_FONT_NAME.to_owned(),
        std::sync::Arc::new(egui::FontData::from_static(include_bytes!(
            "../../assets/fonts/IBMPlexSans-Regular.ttf"
        ))),
    );
    definitions
        .families
        .entry(egui::FontFamily::Proportional)
        .or_default()
        .insert(0, PRIMARY_FONT_NAME.to_owned());
    definitions
}

pub(crate) fn apply(context: &egui::Context) {
    context.set_fonts(definitions());
}

#[cfg(test)]
mod tests {
    use super::*;
    use egui_kittest::kittest::Queryable;

    const REQUIRED_UI_TEXT: &str = "Evidências Incidentes Detecções Análise\n\
        Nenhum evento corresponde ao filtro aplicado.\n\
        AÇÃO çãõéêíóúÇ Il1|0O5S8B 2026-11-25 11:23:45 UTC … → × ≥";

    #[test]
    fn plex_is_primary_and_standard_fallbacks_remain() {
        let definitions = definitions();
        assert!(definitions.font_data.contains_key(PRIMARY_FONT_NAME));
        let proportional = &definitions.families[&egui::FontFamily::Proportional];
        assert_eq!(
            proportional.first().map(String::as_str),
            Some(PRIMARY_FONT_NAME)
        );
        assert!(proportional.iter().any(|name| name == "Ubuntu-Light"));
        assert!(
            !definitions.families[&egui::FontFamily::Monospace]
                .iter()
                .any(|name| name == PRIMARY_FONT_NAME),
            "a fonte proporcional não deve alterar hashes/código monospace"
        );
    }

    #[test]
    fn required_ui_text_survives_strict_glyph_checks() {
        // Sem allow_missing_glyphs: um caractere ausente falha o harness.
        let mut harness = egui_kittest::Harness::builder()
            .with_size(egui::vec2(780.0, 240.0))
            .with_context_setup(apply)
            .build_ui(|ui| {
                ui.label(REQUIRED_UI_TEXT);
            });
        harness.run();
        assert!(harness.get_by_label(REQUIRED_UI_TEXT).rect().max.x <= 780.0);
    }
}
