<div align="center">
  <img src="assets/banner.webp?v=1.4.0" alt="Antigravity Account Monitor — Track quotas. Switch cleanly." width="100%" />
  <br />
  <h1>Antigravity Account Monitor</h1>
  <p><strong>Track live quotas, offline reset countdowns, and switch Google accounts cleanly inside Google Antigravity.</strong></p>
  <p>
    <strong>English</strong> · <a href="README.fa.md">فارسی</a>
  </p>
  <p>
    <a href="https://github.com/omid-io/antigravity-account-monitor"><img src="https://img.shields.io/github/last-commit/omid-io/antigravity-account-monitor?style=flat-square&label=last%20commit" alt="Last commit" /></a>
    <a href="https://github.com/omid-io/antigravity-account-monitor/blob/master/LICENSE"><img src="https://img.shields.io/github/license/omid-io/antigravity-account-monitor?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows-0078D6?style=flat-square&logo=windows11&logoColor=white" alt="Windows" />
    <img src="https://img.shields.io/badge/Node.js-22.4%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22.4 or newer recommended" />
  </p>
  <p>
    <a href="#features">Features</a> ·
    <a href="#quick-start">Quick start</a> ·
    <a href="#using-the-monitor">Usage</a> ·
    <a href="#cli-reference">CLI</a> ·
    <a href="#security-and-data">Security</a>
  </p>
</div>

---

## What it does

**Antigravity Account Monitor** is a Windows-focused in-app quota monitor and account assistant for Google Antigravity Desktop (`2.38+ / 2.40+`).

By default (**Monitor Mode**), it **never reads, copies, or swaps OAuth tokens**. It displays live 5-hour and weekly quotas for your active account from Antigravity's local Language Server, computes standby accounts' reset countdowns **100% offline**, and provides one-click **`+ Add`** / **`⇄ Switch`** buttons that trigger Antigravity's official `AuthLogout` and open Google Sign-In in your browser.

For users who want 1-click in-app switching without opening Chrome, an **optional `Instant Swap` toggle** (off by default) can be enabled in the footer after a clear notice.

<div align="center">
  <img src="assets/preview.webp?v=1.4.0" alt="Antigravity Account Monitor - In-App Glassmorphic Modal & Quota Dashboard" width="85%" style="max-width: 720px;" />
  <p><em>In-app glassmorphic monitor with live active quota telemetry, offline reset countdowns, official Add/Switch buttons, and optional Instant Swap toggle.</em></p>
</div>

A lightweight Node.js sidecar connects to the Antigravity renderer through the ASAR Bootloader / Chrome DevTools Protocol (CDP), queries quota only for the currently active account via Antigravity's local Language Server (`authBootstrap` on `v2.40+`), and stores only non-sensitive profile metadata in Monitor Mode.

> [!IMPORTANT]
> The current implementation targets **Windows**. It reads and writes the Antigravity credential in **Windows Credential Manager** and uses Antigravity paths under `%APPDATA%`. macOS and Linux are not currently supported by this codebase.

## Features

| Feature | What you get |
| --- | --- |
| **In-app monitor panel** | A compact quota dashboard injected into the Antigravity desktop sidebar opposite **Settings**. |
| **Zero-token Monitor Mode (Default)** | Stores only account emails, plan names, and UTC reset timestamps—zero OAuth tokens read or saved. |
| **Official `+ Add` / `⇄ Switch`** | Triggers Antigravity's official `AuthLogout` and auto-clicks **Continue with Google** so you sign in normally in Chrome (with `login_hint` support). |
| **Optional `Instant Swap` toggle** | Off by default. When explicitly enabled by the user, saves DPAPI-encrypted local session snapshots for 1-click in-app switching (`gemini:antigravity-unified` on `v2.40+`). |
| **Offline reset & countdowns** | Inactive accounts are never polled externally; their remaining percentages and reset timestamps are tracked locally and automatically refill to `100%` once the stored UTC reset time passes. |
| **CLI** | List accounts, inspect status, view logs, and check for updates. |
| **No model-traffic proxy** | Does not proxy or intercept model requests; quota reads use Antigravity's local Language Server interface exclusively for the active account. |

### A note about quota data

Only the **active account** is queried through Antigravity's local Language Server RPC when you open the panel or right before switching away from it. Saved inactive accounts are **never** polled online; they display their last recorded snapshot and automatically compute countdowns and `100%` refills offline using stored UTC reset timestamps.

## Quick start

### Requirements

- **Windows 10 / 11**, **macOS**, or **Linux** (with `secret-tool` / Secret Service).
- Google Antigravity Desktop installed and signed in at least once.
- Node.js **22.4+ recommended** for stable built-in WebSocket support used by the CDP bridge. `package.json` currently declares `node >=18`, but older Node versions may require the experimental WebSocket flag or may not support the CDP connection as expected.
- On Windows: PowerShell and access to the current Windows user's Credential Manager. On macOS: built-in `security` Keychain CLI. On Linux: `secret-tool` (`libsecret-tools`).

### Option 1: 1-Line Native Windows PowerShell (Recommended — Zero Dependency)

Install or update directly from PowerShell with zero prerequisites (no npm, git, or clone needed):

```powershell
irm https://raw.githubusercontent.com/omid-io/antigravity-account-monitor/master/install.ps1 | iex
```

### Option 2: 1-Line npm / npx (Zero Clone Needed)

Install via npm registry (legacy package name `antigravity-account-switcher`) with a single command:
```powershell
npx antigravity-account-switcher install
```

To update to the latest release with live hot-reload:
```powershell
npx antigravity-account-switcher update
```

Check system status and live account health:
```powershell
npx antigravity-account-switcher status
```

### Option 3: Install from source

```powershell
git clone https://github.com/omid-io/antigravity-account-monitor.git
cd antigravity-account-monitor
npm run install-plugin
```

The installer installs the project into:

```text
%USERPROFILE%\.gemini\config\plugins\antigravity-account-switcher
```

### Option 4: Antigravity Marketplace Card

For users inside Antigravity with marketplace integration enabled, invoke via:
```html
<plugin-card catalog-id="antigravity-account-switcher"></plugin-card>
```

It also attempts to inject the updated UI into a running Antigravity window. On a first install, or when live reload is unavailable, restart Antigravity or reload its window.

To remove the installed plugin later:

```powershell
npm run uninstall-plugin
```

## Using the monitor

1. Open Antigravity and locate the circular **Account Monitor** control in the sidebar area (opposite the **Settings** gear icon).
2. Open the panel to view your active account's live 5-hour/weekly quota and offline reset countdowns for standby accounts.
3. Click **`+ Add`** or **`⇄ Switch`** in the footer to trigger an official `AuthLogout` and open Google Sign-In in Chrome. Once signed in, the monitor automatically detects and tracks the new active account—even if you sign out/in manually from Antigravity Settings.
4. *(Optional)* Toggle **`Instant Swap`** in the footer if you prefer 1-click in-app switching using DPAPI-encrypted local session snapshots. Per-card **`Switch`** buttons appear only while `Instant Swap` is enabled.

> **One active account at a time:** this tool monitors and switches the active session in one Antigravity installation. It does not run concurrent sessions or pool account quotas.

## CLI reference

Run commands via `npx antigravity-account-switcher <command>` (or `node bin/cli.js <command>` when working in the cloned repo):

| Command | Description |
| --- | --- |
| `npx antigravity-account-switcher list` | List saved profiles and their available quota snapshots. |
| `npx antigravity-account-switcher switch <email-or-id>` | Switch to a saved profile. |
| `npx antigravity-account-switcher snapshot "Work Account"` | Save or update a snapshot of the current session with a label. |
| `npx antigravity-account-switcher status` | Show the sidecar connection, installed version, and vault account count. |
| `npx antigravity-account-switcher logs 100` | Print the most recent 100 log lines. |
| `npx antigravity-account-switcher check-update` | Check the configured update sources for a newer version. |
| `npx antigravity-account-switcher start` | Start the sidecar manually. |
| `npx antigravity-account-switcher uninstall` | Remove the installed plugin. |
| `npx antigravity-account-switcher --help` | Show CLI help. |

If the sidecar is offline when `switch` is run, the CLI can update the saved Windows credential, but Antigravity may need a manual restart or reload before the change is reflected in the UI.

## How it is put together

```mermaid
flowchart TD
    A[Antigravity Desktop Renderer] <-->|Chrome DevTools Protocol| B[Node.js Sidecar]
    B <-->|Local HTTP API :51444| C[Injected Account Panel]
    B --> D[Vault Manager]
    D --> E[OS Keyring: WinCred / Keychain / Secret Service]
    D --> F[Encrypted Session Vault]
    B --> G[Quota Poller]
    G <-->|Local Language Server RPC| A
```

The sidecar exposes its local API on `127.0.0.1:51444`. The CDP bridge discovers Antigravity's `DevToolsActivePort` file under `%APPDATA%\Antigravity` and connects to the renderer's WebSocket debugger endpoint.

## Security and data

> [!NOTE]
> **3-Tier Cross-Platform Session Protection:** Saved session files in `~/.gemini/antigravity-switcher/vault/sessions/` are encrypted using **Windows DPAPI** (`CurrentUser`) on Windows, or **AES-256-GCM** (with a `0600` local key) on macOS/Linux, with a non-blocking plaintext fallback if OS encryption is unavailable.

| Data | Location |
| --- | --- |
| Profile index & settings | `~/.gemini/antigravity-switcher/vault/profiles.json` & `settings.json` |
| Saved session snapshots *(only when Instant Swap is enabled)* | `~/.gemini/antigravity-switcher/vault/sessions/` |
| Active Antigravity credential *(read/written only when Instant Swap is enabled)* | OS Keyring (`LegacyGeneric:target=gemini:antigravity-unified` on `v2.40+` / `gemini:antigravity` on older versions) |
| Active account email metadata | `%APPDATA%\Antigravity\app_storage.json` (Windows), `~/Library/Application Support/Antigravity/app_storage.json` (macOS), `~/.config/Antigravity/app_storage.json` (Linux) |

Keep your Windows user account and device protected. Do not commit, upload, or share the vault, session JSON files, or diagnostic logs without reviewing them for sensitive account information. The project does not claim to make account switching policy-proof or risk-free; use accounts you own and follow the terms that apply to your Google and Antigravity accounts.

The app's version checker may contact the npm registry and GitHub to check for updates. Quota retrieval itself is performed through the Antigravity local Language Server interface.

## Troubleshooting

**The account control does not appear**  
Reload or restart Antigravity, then run `npx antigravity-account-switcher status` (or `node bin/cli.js status`). The CDP bridge looks for `%APPDATA%\Antigravity\DevToolsActivePort`; if Antigravity does not expose that file, live UI injection and reload features may be unavailable.

**Quota values look stale or unavailable**  
Open the panel while Antigravity is running to refresh the active account from the local Language Server. Inactive accounts update automatically offline once their stored UTC reset timestamps elapse.

**The CLI changed the credential but the UI still shows the old account**  
Check that the sidecar is online with `npx antigravity-account-switcher status`. If the CDP connection is unavailable, restart or reload Antigravity manually after switching.

## Development

```powershell
# Run the sidecar directly
npm run start

# Run the repository test suite
npm test
```

The tests exercise the local profile vault and session integration. For development, use a dedicated Windows test account/profile rather than a production environment containing credentials you cannot afford to modify.

## License

Released under the [MIT License](LICENSE).

---

<div align="center">
  <sub>Built for developers who switch accounts — not context.</sub>
</div>
