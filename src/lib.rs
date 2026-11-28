//! Núcleo headless do Lume.
//!
//! A biblioteca mantém a camada de serviço reutilizável pela CLI e por futuras
//! integrações locais. Não expõe rede nem estabelece compatibilidade externa;
//! o contrato da interface Tauri continua sendo o subprocesso `dfir-app`.

pub mod application;
pub mod cli;
pub mod config;
pub mod error;
pub mod infrastructure;
pub mod persistence;
pub mod service;
pub mod text_safety;
