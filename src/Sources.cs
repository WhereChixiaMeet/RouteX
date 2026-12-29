using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows.Forms;

using static NetProbe.Tr;

namespace NetProbe
{
    public enum Source { None, Vpn, Subs }
    public static class ConnectionSources
    {
        public static Source Resolve(bool hybrid,int configs,int servers,int selected)
        {
            if(configs<=0)return servers>0?Source.Subs:Source.None;
            if(servers<=0||!hybrid)return Source.Vpn;
            return selected==1?Source.Subs:Source.Vpn;
        }
        public static bool NeedsChoice(bool hybrid,int configs,int servers){return hybrid&&configs>0&&servers>0;}
    }

    // 3.0: логика источников (ТЗ, раздел 4) и единый сегмент ROUTE | VPN | DPI.
    //  • туннелей ≥ 1 и гибрид выключен → работает только Primary VPN, подписки заблокированы;
    //  • туннелей нет → источник — подписки (xray); VPN/ROUTE подключают подписку, «туннель не назначен» — один раз за установку;
    //  • ни туннелей, ни подписок → чистый DPI-модуль, VPN/ROUTE серые;
    //  • Режим гибрида (Настройки) → оба источника, ручной тумблер «Primary VPN ⇄ Subscriptions». Приоритет — Primary VPN.
    public partial class MainForm
    {
        int TunnelCount { get { try { return Tunnels.Names().Count; } catch { return 0; } } }
        bool HasSubs { get { try { return ServerStore.Snapshot().Count > 0; } catch { return false; } } }

        sealed class TunnelPresentation
        {
            public string Name, Raw, RawEndpoint;
            public bool Xray;
            public ServerEntry Entry;
        }
        TunnelPresentation[] tunnelPresentation = Array.Empty<TunnelPresentation>();

        void RefreshTunnelPresentation(IEnumerable<string> names = null)
        {
            tunnelPresentation = (names ?? Tunnels.Names()).Select(name =>
            {
                bool xray = TunnelProto.IsXray(name);
                return new TunnelPresentation
                {
                    Name = name, Xray = xray,
                    Entry = xray ? TunnelProto.Load(name) : null,
                    Raw = xray ? "" : Tunnels.Read(name),
                    RawEndpoint = xray ? "" : Tunnels.Endpoint(name)
                };
            }).ToArray();
        }

        Source DisplaySource() { return ConnectionSources.Resolve(st.HybridMode, tunnelPresentation.Length, HasSubs ? 1 : 0, st.Source); }
        TunnelPresentation DisplayTunnel(string name) { return tunnelPresentation.FirstOrDefault(t => string.Equals(t.Name, name, StringComparison.OrdinalIgnoreCase)); }
        string DisplayEngineName(string name)
        {
            var tunnel = DisplayTunnel(name);
            if (tunnel?.Xray != true) return "WireSock";
            string protocol = tunnel.Entry?.Protocol ?? "vless";
            if (protocol == "awg") return "AmneziaWG · mihomo";
            return (protocol == "vmess" ? "VMess" : protocol == "trojan" ? "Trojan" : "VLESS") + " · xray";
        }

        Source ActiveSource()
        {
            return ConnectionSources.Resolve(st.HybridMode,TunnelCount,HasSubs?1:0,st.Source);
        }

        void NotifySubscriptionPriority()
        {
            if(st.HybridMode||TunnelCount==0||!HasSubs||st.SubscriptionPriorityNotified)return;
            st.SubscriptionPriorityNotified=true;st.Save();
            Notice.Show(this,"Connection source","Subscriptions are unavailable while Hybrid mode is off and a config exists. Primary config will be used. Enable Hybrid mode in Engine settings to choose between sources.");
        }

        // почему подписки сейчас нельзя подключать (null — можно)
        string SubsBlockedReason()
        {
            if (TunnelCount > 0 && !st.HybridMode) return Tx("Есть Primary VPN — подписки отключены; включи Режим гибрида в Настройках");
            if (st.HybridMode && ActiveSource() == Source.Vpn) return Tx("Активный источник — Primary VPN; переключи тумблер на Subscriptions");
            return null;
        }

        bool AnyActive { get { return router.Active || xm.Active; } }

        // движок VPN-канала для Монитора: подписка — тип сервера из xray (vless+reality …), туннель — протокол Primary VPN
        string EngineText()
        {
            bool subs = !router.Active && (xm.Active || DisplaySource() == Source.Subs);
            if (subs)
            {
                var cur = ServerStore.Find(st.ActiveServer);
                return cur != null ? cur.Transport.ToUpperInvariant().Replace("+", " · ") + " · xray" : "xray";
            }
            if (DisplaySource() == Source.None) return Tx("нет источника");
            string t = router.Active && router.OnBackup ? st.BackupTunnel : st.PrimaryTunnel;
            if (string.IsNullOrEmpty(t)) return Tx("туннель не выбран");
            var config = DisplayTunnel(t);
            if (config?.Entry?.Protocol == "awg") return "AMNEZIAWG · mihomo TUN";
            if (config?.Xray == true) return (config.Entry?.Transport.ToUpperInvariant().Replace("+", " · ") ?? "VLESS") + " · xray TUN";
            return "WIREGUARD · WireSock";
        }

        // Short label for the widget and the sidebar: only the protocol (VLESS, VMess, Trojan, WireGuard); the Monitor
        // card keeps the full transport / security / engine line from EngineText
        string EngineShort()
        {
            bool subs = !router.Active && (xm.Active || DisplaySource() == Source.Subs);
            string proto = null;
            if (subs) { var cur = ServerStore.Find(st.ActiveServer); proto = cur != null ? cur.Protocol : null; }
            else
            {
                if (DisplaySource() == Source.None) return "";
                string t = router.Active && router.OnBackup ? st.BackupTunnel : st.PrimaryTunnel;
                if (string.IsNullOrEmpty(t)) return "";
                var config = DisplayTunnel(t);
                if (config?.Xray != true) return "WireGuard";
                proto = config.Entry?.Protocol;
            }
            switch ((proto ?? "").ToLowerInvariant())
            {
                case "awg": return "AmneziaWG";
                case "vless": return "VLESS";
                case "vmess": return "VMess";
                case "trojan": return "Trojan";
                case "shadowsocks": case "ss": return "Shadowsocks";
                case "socks": return "SOCKS";
                case "http": return "HTTP";
                default: return string.IsNullOrEmpty(proto) ? "" : proto.ToUpperInvariant();
            }
        }

        void UpdateEngineLabel()
        {
            if (cardVpn == null || cardVpn.IsDisposed || pVpn == null) return;
            string s = EngineText() + "  ·  " + pVpn.Describe;
            if (cardVpn.Sub != s) { cardVpn.Sub = s; cardVpn.Invalidate(); }
        }

        // домены в списках приложений не работают только у WireGuard (WireSock); подписки и VLESS/VMess/Trojan идут через TUN (sing-box)
        bool DomainsGray() { return ActiveSource() == Source.Vpn && !TunnelProto.IsXray(st.PrimaryTunnel); }

        // причины недоступности чипов (null — доступен)
        string[] ChipReasons()
        {
            var r = new string[3];
            var src = ActiveSource();
            if (src == Source.None) r[0] = r[1] = Tx("Нет ни туннелей, ни подписок — работает только DPI. Добавь туннель в «Конфиги» или подписку на Subscriptions");
            else if (src == Source.Vpn && TunnelProto.IsXray(st.PrimaryTunnel))
            {
                string miss = TunnelProto.Missing(TunnelProto.Load(st.PrimaryTunnel));
                if (miss != null) r[0] = r[1] = Tx("Основной туннель «") + st.PrimaryTunnel + "»: " + miss + Tx(" (вкладка «Конфиги»)");
            }
            else if (src == Source.Vpn && !System.IO.File.Exists(st.WiresockPath)) r[0] = r[1] = Tx("WireSock не установлен — VPN-режимы недоступны");
            if (ZapretRunner.Check(st.ZapretPath) != null) { r[2] = Tx("zapret не найден — DPI недоступен"); if (r[0] == null) r[0] = null; }
            return r;
        }

        // клик по чипу сегмента — только выбор режима (подключение — кнопкой «VPN · ВКЛ»).
        // Если что-то уже подключено, новый режим применяется сразу (переподключение).
        void ChipClick(int m)
        {
            var mode = (RouteMode)m;
            if (st.RunMode == mode) return;
            st.SetRunMode(mode); st.Save(); Logger.Write(LogLevel.Info, Tx("Режим: ") + Router.ModeName(mode));
            if (AnyActive) ConnectCurrent(true);
            UpdateModeUi();
        }

        // ---- верхние кнопки, одинаковые на Routing и Subscriptions: VPN · ВКЛ/ВЫКЛ, DPI · ВКЛ/ВЫКЛ, Маршрут ----
        sealed class TopButtons { public PowerSlider Vpn, Dpi; public FlatButton Route; }
        readonly List<TopButtons> topButtons = new List<TopButtons>();

        TopButtons NewTopButtons(Control page, Func<string> preferServer)
        {
            var t = new TopButtons();
            t.Vpn = new PowerSlider("VPN");
            t.Vpn.Click += (s, e) => VpnButtonClick(preferServer != null ? preferServer() : null);
            t.Dpi = new PowerSlider("DPI");
            t.Dpi.Click += (s, e) => { ToggleDpi(); UpdateModeUi(); };
            t.Route = new FlatButton(Tx("Маршрут")) { Glyph = "\uE721", Height = Theme.S(36) }.AutoW();
            t.Route.Click += (s, e) => ShowRoute(null, null);
            var tip = Ui.Tip();
            tip.SetToolTip(t.Vpn, Tx("Подключить / отключить текущий режим из активного источника (Primary VPN или подписка)"));
            tip.SetToolTip(t.Dpi, Tx("DPI (zapret) параллельно — не выключается кнопкой VPN"));
            tip.SetToolTip(t.Route, Tx("Куда идёт домен или приложение: VPN, DPI или напрямую — по тому, что реально запущено"));
            page.Controls.AddRange(new Control[] { t.Route, t.Dpi, t.Vpn });
            t.Vpn.Disposed += (s, e) => topButtons.Remove(t);
            topButtons.Add(t);
            return t;
        }

        // справа налево: VPN, DPI, Маршрут (как в 2.x)
        static void PlaceTopButtons(TopButtons t, int right, int y)
        {
            t.Vpn.Location = new System.Drawing.Point(right - t.Vpn.Width, y);
            t.Dpi.Location = new System.Drawing.Point(t.Vpn.Left - Theme.S(8) - t.Dpi.Width, y);
            t.Route.Location = new System.Drawing.Point(t.Dpi.Left - Theme.S(8) - t.Route.Width, y);
        }

        void VpnButtonClick(string preferServer,bool sourceChosen=false)
        {
            if (AnyActive || pendingXConnect != null) { DisconnectAll(); UpdateModeUi(); return; }
            if(!sourceChosen&&st.RunMode!=RouteMode.DpiOnly&&ConnectionSources.NeedsChoice(st.HybridMode,TunnelCount,HasSubs?1:0)){
                bool ignored;int choice=Notice.Show(this,"Connection source","Choose the source for this connection.",new[]{"Primary config","Subscriptions","Cancel"},null,out ignored);
                if(choice<0||choice>1)return;st.Source=choice;st.Save();
            }
            // на вкладке Subscriptions выбранный в таблице сервер — если подписки сейчас активный источник
            if (preferServer != null && st.RunMode != RouteMode.DpiOnly && ActiveSource() == Source.Subs && ServerStore.Find(preferServer) != null)
            { st.ActiveServer = preferServer; st.Save(); }
            ConnectCurrent(true);
            UpdateModeUi();
        }

        void UpdateTopButtons()
        {
            SyncRoutingSource();
            bool on = AnyActive, dpi = router.ManualDpi || router.Dpi.Running;
            string why = ChipReasons()[(int)st.RunMode];
            foreach (var t in topButtons.ToList())
            {
                if (t.Vpn.IsDisposed) continue;
                bool connecting = pendingXConnect != null || router.State == RouteState.Connecting;
                t.Vpn.SetState(on, connecting, "VPN  ·  " + (connecting ? Tx("Подключение…") : on ? Tx("ВКЛ") : Tx("ВЫКЛ")));
                t.Vpn.Enabled = on || why == null;
                t.Dpi.SetState(dpi, false, "DPI  ·  " + (dpi ? Tx("ВКЛ") : Tx("ВЫКЛ")));
            }
        }

        void SetMode(RouteMode m)
        {
            if (st.RunMode == m) return;
            st.SetRunMode(m); st.Save();
            if (AnyActive) ConnectCurrent(true);
            UpdateModeUi();
        }

        // подключить текущий режим из текущего источника (reconnect = уже что-то работает)
        void ConnectCurrent(bool fromUser)
        {
            var mode = st.RunMode;
            if (mode == RouteMode.DpiOnly)
            {
                if (xm.Active) xm.Disconnect();
                StartProbe(); router.Connect();
                return;
            }
            var src = ActiveSource();
            if(fromUser)NotifySubscriptionPriority();
            if (src == Source.None)
            {
                if (fromUser) Notice.Show(this, Tx("Нет источника"), Tx("Нет ни туннелей, ни подписок — RouteX работает как чистый DPI-модуль. Добавь туннель в «Конфиги» или подписку на вкладке Subscriptions."));
                return;
            }
            if (src == Source.Vpn)
            {
                if (!Tunnels.Exists(st.PrimaryTunnel))
                {
                    // туннели есть, но основной не выбран — берём первый
                    var first = Tunnels.Names().FirstOrDefault();
                    if (first == null) return;
                    st.PrimaryTunnel = first; st.Save(); LoadConnectUi();
                }
                if (xm.Active) xm.Disconnect(); // приоритет Primary VPN: один активный источник
                StartProbe(); router.Connect();
                return;
            }
            // источник — подписки
            if (router.Active) router.Disconnect();
            var pick = ServerStore.Find(st.ActiveServer);
            if (pick == null)
            {
                var all = ServerStore.Snapshot();
                pick = all.Where(x => x.Delay > 0).OrderBy(x => x.Delay).FirstOrDefault() ?? all.FirstOrDefault();
            }
            if (pick == null) return;
            if (xm.Active && st.ActiveServer == pick.Id) { xm.ReapplyDpi(); return; } // уже подключено: режим ROUTE/VPN меняет только DPI
            XConnect(pick.Id, true);
        }

        // «Отключить» гасит оба источника всегда, даже если состояние ещё не дошло до UI (xray в очереди / ставится ядро)
        void DisconnectAll()
        {
            pendingXConnect = null;
            if (router.Active) router.Disconnect(); // при Off не трогаем: winws кнопки DPI живёт отдельно
            xm.Disconnect();
        }

        // тумблер источника (только в гибриде)
        void PickSource(int v)
        {
            if (!st.HybridMode) return;
            st.Source = v; st.Save();
            Logger.Write(LogLevel.Info, Tx("Источник: ") + (v == 0 ? "Primary VPN" : "Subscriptions"));
            if (AnyActive && st.RunMode != RouteMode.DpiOnly) ConnectCurrent(true);
            UpdateModeUi();
        }

        // Включение Режима гибрида: предупреждение один раз (с галочкой «больше не показывать»)
        bool ConfirmHybrid()
        {
            if (st.HybridWarned) return true;
            bool dont;
            int r = Notice.Show(this, Tx("Режим гибрида"), Tx("Подписки не проверены: возможны непроверенные каналы. Приоритет всегда у Primary VPN: пока туннель поднят, основной трафик идёт через него."),
                new[] { Tx("Включить"), Tx("Отмена") }, Tx("Больше не показывать"), out dont);
            if (r != 0) return false;
            if (dont) { st.HybridWarned = true; st.Save(); }
            return true;
        }

        readonly List<ModeSegment> segments = new List<ModeSegment>();
        ModeSegment NewSegment()
        {
            var s = new ModeSegment();
            s.ChipClicked += ChipClick;
            s.Disposed += (o, e) => segments.Remove(s);
            segments.Add(s);
            return s;
        }

        // состояние всех сегментов и тумблера источника — из реального состояния router / xray
        void UpdateModeUi()
        {
            var why = ChipReasons();
            foreach (var s in segments.ToList())
            {
                if (s.IsDisposed) continue;
                s.Selected = (int)st.RunMode;
                s.Active = AnyActive;
                for (int i = 0; i < 3; i++) s.Disabled[i] = why[i];
                s.Invalidate();
            }
            if (srcSwitch != null && !srcSwitch.IsDisposed)
            {
                srcSwitch.Value = ActiveSource() == Source.Subs ? 1 : 0;
                srcSwitch.SetReason(!st.HybridMode ? Tx("Доступно только в Режиме гибрида (Настройки)") : TunnelCount == 0 ? Tx("Нет туннелей — работает только Subscriptions") : !HasSubs ? Tx("Нет подписок — работает только Primary VPN") : null);
            }
            if (cbRunMode != null && !cbRunMode.IsDisposed && cbRunMode.SelectedIndex != st.Mode) cbRunMode.SelectedIndex = st.Mode;
            UpdateTopButtons();
            ApplyTunLockUi(TunSettingsLocked);
            UpdateEngineLabel();
            if (listCards != null) foreach (var lc in listCards) if (lc != null && !lc.IsDisposed) lc.Box.Invalidate(); // серые домены зависят от источника
            if (miModes != null) for (int i = 0; i < 3; i++) miModes[i].Checked = i == st.Mode;
            UpdateSide();
        }
    }
}
