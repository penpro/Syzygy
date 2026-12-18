//! Syzygy Tauri backend. Domain logic lives in the modules below; this file wires up
//! state and command handlers. The persisted frontend preference owns engine startup.
mod automation;
mod child_lifetime;
pub mod collaboration_device_trust;
pub mod collaboration_identity;
pub mod collaboration_relay_membership;
mod collaboration_relay_runtime;
pub mod collaboration_relay_server;
pub mod credential_vault;
mod documents;
mod downloads;
pub mod drive_projects;
mod engine;
pub mod google_auth;
pub mod google_drive;
mod knowledge;
pub mod lan_agent;
mod lan_dev_coordinator;
mod lan_runtime;
pub mod mcp;
mod mcp_setup;
pub mod model_provider;
mod platform_contracts;
pub mod plugin_runtime;
#[doc(hidden)]
pub mod provider_runtime;
pub mod provider_stream;
mod state;
mod updates;
mod vision;

use state::{Downloads, Engine, Granted, KnowledgeCache, MainModel, VisionEngine};
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Engine(Mutex::new(None)))
        .manage(KnowledgeCache(Mutex::new(HashMap::new())))
        .manage(VisionEngine(Mutex::new(None)))
        .manage(MainModel(Mutex::new(None)))
        .manage(Downloads(Mutex::new(HashMap::new())))
        .manage(Granted(Mutex::new(HashSet::new())))
        .manage(automation::AutomationState::default())
        .manage(collaboration_relay_runtime::CollaborationRelayRuntime::default())
        .manage(lan_dev_coordinator::LanDevCoordinatorRuntime::default())
        .manage(lan_runtime::LanAgentRuntime::default())
        .manage(provider_runtime::ProviderRuntimeState::default())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            if let Err(error) = automation::start(app.handle()) {
                // MCP is an optional local interoperability surface. A locked/unwritable temp
                // directory must not prevent the primary desktop workspace from opening.
                log::warn!("Live MCP bridge unavailable: {error}");
            }
            {
                // A session that crashed or was force-ended before engines were bound to the app's
                // lifetime may have left a model loaded. Stop only engines whose Syzygy is gone.
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    engine::reclaim_leftover_engines(&handle);
                });
            }
            if let Err(error) = collaboration_relay_runtime::start_saved(app.handle()) {
                // Hosting is opt-in. Invalid saved settings must never block the local workspace.
                log::warn!("App-managed collaboration relay unavailable: {error}");
            }
            if let Err(error) = lan_dev_coordinator::start_saved(app.handle()) {
                // Developer mode is optional and must never block the local research workspace.
                log::warn!("Private LAN developer coordinator unavailable: {error}");
            }
            if let Err(error) = lan_runtime::start_saved(app.handle()) {
                // Invalid or unavailable opt-in LAN settings must not block the local workspace.
                log::warn!("Private LAN test connection unavailable: {error}");
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            match event {
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    // This callback is synchronous. Normally the window disappears only after
                    // Windows confirms llama-server exited and released its DLLs and listener.
                    // If that cannot be confirmed the user is asked, never trapped: on Windows
                    // every helper is in this process's kill-on-close job and ends as it exits.
                    let app = window.app_handle().clone();
                    if let Err(error) = engine::shutdown_engine_state(&app) {
                        api.prevent_close();
                        log::error!("Local AI did not confirm shutdown at close: {error}");
                        offer_close_anyway(
                            &app,
                            "Local AI did not finish closing",
                            format!("Syzygy could not confirm that local AI stopped.\n\n{error}"),
                        );
                    } else {
                        let service_errors = shutdown_background_services(&app);
                        if service_errors.is_empty() {
                            automation::cleanup(&app);
                        } else {
                            api.prevent_close();
                            let details = service_errors.join("\n");
                            log::error!("A collaboration background service did not confirm shutdown at close: {details}");
                            offer_close_anyway(
                                &app,
                                "Collaboration service did not finish closing",
                                format!("Syzygy could not confirm that a collaboration background service released its process or listener.\n\n{details}"),
                            );
                        }
                    }
                }
                tauri::WindowEvent::Destroyed => {
                    // Covers programmatic destruction paths that do not emit CloseRequested.
                    automation::cleanup(window.app_handle());
                    if let Err(error) = lan_runtime::shutdown(window.app_handle()) {
                        log::error!("Private LAN test connection did not shut down cleanly: {error}");
                    }
                    if let Err(error) = lan_dev_coordinator::shutdown(window.app_handle()) {
                        log::error!(
                            "Private LAN developer coordinator did not shut down cleanly: {error}"
                        );
                    }
                    if let Err(error) =
                        collaboration_relay_runtime::shutdown(window.app_handle())
                    {
                        log::error!("App-managed collaboration relay did not shut down cleanly: {error}");
                    }
                    if let Err(error) = engine::shutdown_engine_state(window.app_handle()) {
                        log::error!(
                            "Local AI resource verification failed during window destruction: {error}"
                        );
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            engine::gpu_vram,
            engine::vram_total_mb,
            engine::list_models,
            engine::model_dir_path,
            engine::start_engine,
            engine::model_files,
            engine::delete_model,
            engine::shutdown_engine,
            knowledge::folder_info,
            knowledge::retrieve_context,
            knowledge::extract_pdf,
            documents::compile_typst,
            documents::open_path,
            documents::save_document,
            documents::list_documents,
            documents::read_document,
            documents::save_text_document,
            documents::write_temp_file,
            documents::read_text_file,
            documents::write_to_path,
            documents::save_typst_at,
            documents::grant_path,
            vision::vision_present,
            vision::set_vision_mode,
            vision::list_images,
            vision::read_image_data,
            downloads::start_download,
            downloads::pause_download,
            downloads::download_status,
            google_auth::google_oauth_start,
            google_auth::google_oauth_status,
            google_auth::google_oauth_connection,
            google_auth::google_oauth_cancel,
            google_auth::google_oauth_disconnect,
            google_auth::google_drive_create_folder,
            google_drive::google_drive_append_text,
            google_drive::google_drive_list_folder,
            google_drive::google_drive_read_file,
            google_drive::google_drive_retrieve_context,
            google_drive::google_drive_write_sheet_range,
            google_drive::google_drive_workspace,
            google_drive::google_drive_list_workspaces,
            google_drive::google_drive_select_workspace,
            drive_projects::google_drive_project_publish,
            drive_projects::google_drive_project_list,
            drive_projects::google_drive_project_discover,
            drive_projects::google_drive_project_pull,
            drive_projects::google_drive_project_push,
            drive_projects::google_drive_project_compact,
            drive_projects::google_drive_project_title_state,
            drive_projects::google_drive_project_title_update,
            drive_projects::google_drive_project_title_compact,
            drive_projects::google_drive_project_title_repair_inspect,
            drive_projects::google_drive_project_title_repair,
            google_drive::google_drive_mirror_dir,
            google_drive::google_drive_sync_folder,
            google_drive::google_drive_mirror_append_log,
            automation::automation_ready,
            automation::automation_respond,
            lan_runtime::lan_agent_settings,
            lan_runtime::lan_agent_configure,
            lan_runtime::lan_agent_reconnect,
            lan_runtime::lan_pairing_key_create,
            lan_dev_coordinator::lan_dev_coordinator_settings,
            lan_dev_coordinator::lan_dev_coordinator_configure,
            collaboration_relay_runtime::collaboration_relay_settings,
            collaboration_relay_runtime::collaboration_relay_configure,
            collaboration_relay_runtime::collaboration_relay_room_status,
            collaboration_relay_runtime::collaboration_relay_room_create,
            collaboration_relay_runtime::collaboration_relay_member_issue,
            collaboration_relay_runtime::collaboration_relay_member_rotate,
            collaboration_relay_runtime::collaboration_relay_member_revoke,
            collaboration_relay_runtime::collaboration_relay_admin_policy_configure,
            collaboration_identity::collaboration_identity_status,
            collaboration_identity::collaboration_identity_sign_presence,
            collaboration_identity::collaboration_identity_sign_registration,
            collaboration_identity::collaboration_identity_sign_relay_access,
            collaboration_identity::collaboration_identity_sign_relay_admin,
            collaboration_identity::collaboration_identity_sign_relay_admin_decision,
            collaboration_identity::collaboration_identity_sign_relay_admin_approval,
            collaboration_identity::collaboration_identity_sign_research_event,
            collaboration_device_trust::collaboration_device_trust_status,
            collaboration_device_trust::collaboration_device_trust_change,
            mcp_setup::mcp_connection_info,
            mcp_setup::codex_mcp_install_local,
            mcp_setup::codex_mcp_install_lan,
            provider_runtime::provider_generate,
            provider_runtime::provider_generate_stream,
            provider_runtime::provider_continue_source_locator,
            provider_runtime::provider_cancel,
            provider_runtime::provider_adversarial_authorize,
            provider_runtime::provider_adversarial_execute,
            provider_runtime::provider_adversarial_revoke,
            provider_runtime::provider_adversarial_authorization_status,
            provider_runtime::provider_credential_set,
            provider_runtime::provider_credential_status,
            provider_runtime::provider_credential_delete,
            plugin_runtime::plugin_component_run,
            updates::app_version
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

/// Stop the opt-in collaboration services, returning a line per service that did not confirm.
fn shutdown_background_services(app: &tauri::AppHandle) -> Vec<String> {
    let mut errors = Vec::new();
    if let Err(error) = lan_runtime::shutdown(app) {
        errors.push(format!("Developer connection: {error}"));
    }
    if let Err(error) = lan_dev_coordinator::shutdown(app) {
        errors.push(format!("Developer host: {error}"));
    }
    if let Err(error) = collaboration_relay_runtime::shutdown(app) {
        errors.push(format!("Research relay: {error}"));
    }
    errors
}

/// A failed shutdown check must never leave the user with a window that cannot close.
fn offer_close_anyway(app: &tauri::AppHandle, title: &str, problem: String) {
    let consequence = if cfg!(windows) {
        "If you close anyway, Windows stops the local AI and collaboration helpers this window started as Syzygy exits."
    } else {
        "If you close anyway, a helper process this window started may keep running until you end it."
    };
    let app = app.clone();
    app.dialog()
        .message(format!("{problem}\n\n{consequence}"))
        .title(title)
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Close anyway".into(),
            "Keep open".into(),
        ))
        .show({
            let app = app.clone();
            move |close| {
                if !close {
                    return;
                }
                for error in shutdown_background_services(&app) {
                    log::error!("Closing anyway; {error}");
                }
                automation::cleanup(&app);
                app.exit(0);
            }
        });
}
