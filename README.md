# RouteX

Secure connections and per-app routing for Windows, with automatic failover, DPI tools, subscriptions, and connection monitoring.

## Install or update

Download [**RouteX.exe**](https://github.com/WhereChixiaMeet/RouteX/releases/latest/download/RouteX.exe). In an existing installation, use **Settings → Updates → Check RouteX updates**. Keep the existing `config`, core and theme folders when replacing the executable manually.

RouteX requires Windows 10 or 11, .NET Framework 4.8, Microsoft Edge WebView2 Runtime, and administrator access for TUN, WinDivert and firewall operations. Install or update connection and DPI cores from the app. WireGuard configurations require a separate WireSock installation.

## Interface

| Routing | Subscriptions |
|:---:|:---:|
| <a href="docs/images/routex-5.0-routing.png"><img src="docs/images/routex-5.0-routing.png" alt="Routing" width="430"></a> | <a href="docs/images/routex-5.0-subscriptions.png"><img src="docs/images/routex-5.0-subscriptions.png" alt="Subscriptions" width="430"></a> |

Screenshots use a demo profile. [Full gallery](docs/screenshots.md)

## Features

- WireGuard through WireSock; VLESS, VMess and Trojan through xray-core and sing-box TUN.
- Per-app, domain and IP routing with Include, Strict and Exclude lists. Drag entries and use the context menu while disconnected.
- Primary and backup configs, automatic failover, and RU sites direct routing.
- Subscriptions with latency and speed checks, favorites, traffic counters, and server autoswitch.
- DPI strategies and domain lists. Choose a custom DPI source folder; updates are installed there.
- Telegram proxy, connection tests, HTTP latency monitoring, throughput charts, and desktop widgets.
- Theme and accent-aware controls, custom palettes, fonts, backgrounds and Character images.
- Import and export of settings, configs, lists, subscriptions and Character images. Older settings backups remain supported; older backups cannot restore images they never included.

## Connection sources

- A config is available and no subscription server is available: use Primary config.
- A subscription server is available and no config is available: use subscriptions.
- Both sources are available, with Hybrid mode enabled: manual connection asks which source to use.
- Both sources are available, with Hybrid mode disabled: use Primary config; subscription connections are blocked. The explanation is shown once per installation and is retained across updates.

Hybrid mode is in **Settings → Engine → Sources**. RU sites direct, IPv4-only TUN, DNS controls and the TUN stack are also in Engine. Stack choices are `mixed` and `gvisor`; existing installations keep `mixed`. Disconnect before editing TUN settings and reconnect to apply them.

## Monitoring

The latency chart measures HTTP request-to-first-byte time after connection setup; it is not ICMP ping. A failed probe is distinguished from a confirmed connection loss. Polling is capped at 0.7 requests per second per channel; alternates are tried on later scheduled probes instead of retry bursts.

## Build

Run `src\build.cmd` with a .NET SDK installed. The build targets .NET Framework 4.8, restores a pinned Microsoft WebView2 SDK from NuGet with SHA-256 verification, and embeds its managed UI libraries and native loaders. The Microsoft Edge WebView2 Runtime must be installed separately. Third-party license notices are in [docs/licenses](docs/licenses).

## Release history

[Published releases](https://github.com/WhereChixiaMeet/RouteX/releases) · [Release notes](docs/releases) · [Documentation archive](docs/archive)
