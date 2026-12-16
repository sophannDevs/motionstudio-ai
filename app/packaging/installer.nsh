; Per-user installs only (DEPLOYMENT.md §3, DEV-150): skip the "all users or just me" page, which would
; offer a per-machine install that needs administrator rights. The customInstallMode macro and the
; $isForceCurrentInstall variable are electron-builder 26's documented hook (https://www.electron.build/v26/docs/nsis,
; accessed 2026-12-16).
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
