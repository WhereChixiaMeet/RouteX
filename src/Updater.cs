using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Text;
using System.Web.Script.Serialization;

using static NetProbe.Tr;

namespace NetProbe
{
    // Обновления с GitHub: ядро xray (XTLS/Xray-core) и zapret (Flowseal/zapret-discord-youtube)
    public static class Updater
    {
        public const string XrayRepo = "XTLS/Xray-core";
        public const string ZapretRepo = "Flowseal/zapret-discord-youtube";

        public class Release { public string Tag = "", AssetName = "", AssetUrl = ""; public long Size; public DateTime PublishedAt = DateTime.MinValue; /* UTC */ }

        static HttpWebRequest Req(string url, int timeout)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
            var rq = (HttpWebRequest)WebRequest.Create(url);
            rq.UserAgent = "NetProbe/" + MainForm.Version; rq.Timeout = timeout; rq.ReadWriteTimeout = timeout;
            rq.Accept = "application/vnd.github+json";
            return rq;
        }

        // GitHub API без токена — 60 запросов в час на IP. Через VPN этот IP общий с другими людьми, лимит часто уже
        // исчерпан, и API отвечает 403 / 429. Тогда — обычные страницы github.com (у них такого лимита нет).
        public static Release Latest(string repo, Func<string, bool> pick)
        {
            try { return LatestApi(repo, pick); }
            catch (WebException ex)
            {
                var hr = ex.Response as HttpWebResponse;
                int code = hr != null ? (int)hr.StatusCode : 0;
                if (code != 403 && code != 429) throw;
                Logger.Write(LogLevel.Info, "GitHub API " + code + " (" + repo + ") → github.com/releases");
                return LatestHtml(repo, pick);
            }
        }

        static string Page(string url, out Uri final)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
            var rq = (HttpWebRequest)WebRequest.Create(url);
            rq.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) RouteX/" + MainForm.Version; rq.Timeout = 20000; rq.ReadWriteTimeout = 20000;
            rq.Accept = "text/html"; rq.AllowAutoRedirect = true;
            using (var r = (HttpWebResponse)rq.GetResponse())
            using (var sr = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) { final = r.ResponseUri; return sr.ReadToEnd(); }
        }

        // /releases/latest перенаправляет на /releases/tag/<тег>; список файлов — /releases/expanded_assets/<тег>
        public static Release LatestHtml(string repo, Func<string, bool> pick)
        {
            Uri final;
            Page("https://github.com/" + repo + "/releases/latest", out final);
            string path = final != null ? final.AbsolutePath : "";
            int i = path.IndexOf("/releases/tag/", StringComparison.OrdinalIgnoreCase);
            if (i < 0) throw new Exception(Tx("GitHub: не удалось узнать последнюю версию"));
            var rel = new Release { Tag = Uri.UnescapeDataString(path.Substring(i + 14).Trim('/')) };
            string html = Page("https://github.com/" + repo + "/releases/expanded_assets/" + Uri.EscapeDataString(rel.Tag), out final);
            foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(html, "href=\"(/[^\"]+/releases/download/[^\"]+)\""))
            {
                string href = System.Net.WebUtility.HtmlDecode(m.Groups[1].Value);
                string n = Uri.UnescapeDataString(href.Substring(href.LastIndexOf('/') + 1));
                if (!pick(n)) continue;
                rel.AssetName = n; rel.AssetUrl = "https://github.com" + href;
                break;
            }
            return rel;
        }

        static Release LatestApi(string repo, Func<string, bool> pick)
        {
            using (var r = Req("https://api.github.com/repos/" + repo + "/releases/latest", 20000).GetResponse())
            using (var sr = new StreamReader(r.GetResponseStream(), Encoding.UTF8))
            {
                var j = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, object>>(sr.ReadToEnd());
                var rel = new Release { Tag = Convert.ToString(j["tag_name"]) };
                DateTime pub; object po;
                if (j.TryGetValue("published_at", out po) && DateTime.TryParse(Convert.ToString(po), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out pub)) rel.PublishedAt = pub;
                foreach (var ao in (System.Collections.ArrayList)j["assets"])
                {
                    var a = (Dictionary<string, object>)ao;
                    string n = Convert.ToString(a["name"]);
                    if (!pick(n)) continue;
                    rel.AssetName = n; rel.AssetUrl = Convert.ToString(a["browser_download_url"]); rel.Size = Convert.ToInt64(a["size"]);
                    break;
                }
                return rel;
            }
        }

        static string Download(Release rel, Action<string> status)
        {
            string tmp = Path.Combine(Settings.Sub("runtime"), "download-" + Guid.NewGuid().ToString("N").Substring(0, 8)); // всё внутри папки приложения
            Directory.CreateDirectory(tmp);
            string zip = Path.Combine(tmp, rel.AssetName);
            status(Tx("Загрузка ") + rel.AssetName + (rel.Size > 0 ? " (" + (rel.Size / 1048576.0).ToString("0.0") + Tx(" МБ") + ")" : "") + "…");
            using (var r = Req(rel.AssetUrl, 120000).GetResponse())
            using (var src = r.GetResponseStream())
            using (var dst = File.Create(zip)) src.CopyTo(dst);
            string ex = Path.Combine(tmp, "x");
            ZipFile.ExtractToDirectory(zip, ex);
            return ex;
        }

        public static string XrayVersion(Settings st)
        {
            string exe = XrayProcess.Exe(st);
            if (!File.Exists(exe)) return "";
            var r = Proc.Run(exe, "version", 8000);
            var first = r.Out.Split('\n').FirstOrDefault() ?? "";
            var parts = first.Split(' ');
            return parts.Length > 1 ? parts[1] : first.Trim();
        }

        // Обновить xray: xray.exe, geoip.dat, geosite.dat. xray должен быть остановлен вызывающим.
        public static string UpdateXray(Settings st, Action<string> status, Action beforeInstall = null)
        {
            status(Tx("Проверка версии xray…"));
            var rel = Latest(XrayRepo, n => n.Equals(Environment.Is64BitOperatingSystem ? "Xray-windows-64.zip" : "Xray-windows-32.zip", StringComparison.OrdinalIgnoreCase));
            if (rel.AssetUrl == "") return Tx("В релизе нет сборки для Windows");
            string cur = XrayVersion(st);
            if (cur != "" && rel.Tag.TrimStart('v') == cur.TrimStart('v')) return Tx("Уже последняя версия: ") + rel.Tag;
            string ex = Download(rel, status);
            var candidate = st.Clone();
            candidate.XrayDir = ex;
            var probe = new ServerEntry { Protocol = "vless", Address = "127.0.0.1", Port = 443, UserId = "00000000-0000-4000-8000-000000000001" };
            string json = XrayConfig.BuildTest(new List<ServerEntry> { probe }, 10808);
            string error = CheckCore(XrayProcess.Exe(candidate), "run -test -c", XrayProcess.ConfigForCore(candidate, json), ex);
            if (error != null)
            {
                TryDelete(ex);
                return "Xray update rejected before installation: " + error;
            }
            if (beforeInstall != null) beforeInstall(); // the connection is dropped only now, after the download
            Directory.CreateDirectory(st.XrayPath);
            foreach (var f in Directory.GetFiles(ex).OrderBy(f0 => f0.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? 0 : 1))
            {
                string name = Path.GetFileName(f);
                if (!(name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".dat", StringComparison.OrdinalIgnoreCase))) continue;
                if (!CopyCore(f, Path.Combine(st.XrayPath, name))) { TryDelete(ex); return name + " is in use - disconnect the VPN tunnel that runs on xray / sing-box and try again"; }
            }
            TryDelete(ex);
            return "xray " + rel.Tag + Tx(" установлен");
        }

        // AmneziaWG core (5.1.0): mihomo from MetaCubeX/mihomo, the amd64-v1 build (runs on any x64 CPU)
        public const string MihomoRepo = "MetaCubeX/mihomo";
        static bool MihomoAsset(string n)
        {
            n = n.ToLowerInvariant();
            string arch = Environment.Is64BitOperatingSystem ? "mihomo-windows-amd64-v1-v" : "mihomo-windows-386-v";
            return n.StartsWith(arch) && n.EndsWith(".zip");
        }
        public static Release MihomoLatest() { return Latest(MihomoRepo, MihomoAsset); }
        public static string MihomoVersion(Settings st)
        {
            string exe = MihomoProcess.Exe(st);
            if (!File.Exists(exe)) return "";
            var r = Proc.Run(exe, "-v", 8000);
            foreach (var w in (r.Out ?? "").Split(new[] { ' ', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                if (w.Length > 1 && w[0] == 'v' && char.IsDigit(w[1])) return w;
            return "";
        }
        // the archive holds one mihomo-windows-<arch>.exe; it is installed as mihomo\mihomo.exe
        public static string UpdateMihomo(Settings st, Action<string> status, Action beforeInstall = null)
        {
            status("Checking the mihomo version…");
            var rel = MihomoLatest();
            if (rel.AssetUrl == "") return "No Windows build in the mihomo release";
            string cur = MihomoVersion(st);
            if (cur != "" && rel.Tag.TrimStart('v') == cur.TrimStart('v')) return Tx("Уже последняя версия: ") + rel.Tag;
            string ex = Download(rel, status);
            var exe = Directory.GetFiles(ex, "*.exe", SearchOption.AllDirectories).FirstOrDefault();
            if (exe == null) { TryDelete(ex); return "No mihomo.exe in " + rel.AssetName; }
            if (beforeInstall != null) beforeInstall();
            Directory.CreateDirectory(st.MihomoPath);
            // the previous version stays next to it as mihomo.exe.old: a new build that does not start is rolled back at
            // once, and one that starts but connects worse can be put back by hand
            string target = MihomoProcess.Exe(st), old = target + ".old";
            bool had = File.Exists(target);
            if (had) try { File.Copy(target, old, true); } catch { had = false; }
            if (!CopyCore(exe, target)) { TryDelete(ex); return "mihomo.exe is in use - disconnect the AmneziaWG tunnel and try again"; }
            TryDelete(ex);
            if (MihomoVersion(st) == "")
            {
                if (had) { try { File.Copy(old, target, true); } catch { } return "mihomo " + rel.Tag + " does not start on this PC - the previous version " + cur + " was kept"; }
                return "mihomo " + rel.Tag + " does not start on this PC";
            }
            return "mihomo " + rel.Tag + Tx(" установлен");
        }

        public const string SingBoxRepo = "SagerNet/sing-box";

        public static string SingBoxVersion(Settings st)
        {
            string exe = SingBoxProcess.Exe(st);
            if (!File.Exists(exe)) return "";
            var r = Proc.Run(exe, "version", 8000);
            var first = (r.Out.Split('\n').FirstOrDefault() ?? "").Trim();
            return first.StartsWith("sing-box version ") ? first.Substring(17).Trim() : first;
        }

        static bool SingBoxAsset(string n)
        {
            n = n.ToLowerInvariant();
            return n.EndsWith(".zip") && n.Contains("windows-" + (Environment.Is64BitOperatingSystem ? "amd64" : "386")) && !n.Contains("legacy");
        }
        public static Release SingBoxLatest() { return Latest(SingBoxRepo, SingBoxAsset); }

        // Обновить sing-box (ядро TUN). Процесс должен быть остановлен вызывающим.
        public static string UpdateSingBox(Settings st, Action<string> status, Action beforeInstall = null)
        {
            status(Tx("Проверка версии sing-box…"));
            var rel = SingBoxLatest();
            if (rel.AssetUrl == "") return Tx("В релизе нет сборки для Windows");
            string cur = SingBoxVersion(st);
            if (cur != "" && rel.Tag.TrimStart('v') == cur.TrimStart('v')) return Tx("Уже последняя версия: ") + rel.Tag;
            string ex = Download(rel, status);
            string candidate = Directory.GetFiles(ex, "sing-box.exe", SearchOption.AllDirectories).FirstOrDefault();
            if (candidate == null)
            {
                TryDelete(ex);
                return "sing-box update rejected: sing-box.exe was missing from the archive.";
            }
            foreach (bool primary in new[] { false, true })
            {
                var testSettings = st.Clone();
                testSettings.PrimaryXrayTunnel = primary;
                string error = CheckCore(candidate, "check -c", SingBoxConfig.Build(testSettings, new TunLists()), ex);
                if (error != null)
                {
                    TryDelete(ex);
                    return "sing-box update rejected before installation: " + error;
                }
            }
            if (beforeInstall != null) beforeInstall();
            Directory.CreateDirectory(st.SingBoxPath);
            foreach (var f in Directory.GetFiles(ex, "*", SearchOption.AllDirectories))
            {
                string name = Path.GetFileName(f);
                if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".dll", StringComparison.OrdinalIgnoreCase)) { if (!CopyCore(f, Path.Combine(st.SingBoxPath, name))) { TryDelete(ex); return name + " is in use - disconnect the VPN tunnel that runs on xray / sing-box and try again"; } }
            }
            TryDelete(ex);
            return "sing-box " + rel.Tag + Tx(" установлен");
        }

        static string CheckCore(string exe, string command, string json, string directory)
        {
            string config = Path.Combine(directory, "routex-update-check.json");
            try
            {
                File.WriteAllText(config, json, new UTF8Encoding(false));
                var result = Proc.Run(exe, command + " \"" + config + "\"", 8000);
                if (result.Exit == 0) return null;
                return result.StartError ?? (result.TimedOut ? "the configuration check timed out" :
                    (result.Err + "\n" + result.Out).Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).LastOrDefault() ??
                    "configuration check failed with exit code " + result.Exit);
            }
            finally { if (File.Exists(config)) File.Delete(config); }
        }

        public static string ZapretVersion(Settings st)
        {
            foreach (var f in new[] { Path.Combine(st.ZapretPath, "version.txt"), Path.Combine(st.ZapretPath, ".service", "version.txt") })
                try { if (File.Exists(f)) return File.ReadAllText(f).Trim(); } catch { }
            return "";
        }

        // Обновить zapret: bin\ и lists\ (пользовательские *-user.txt не трогаем), general*.bat; стратегии переимпортируются.
        // winws должен быть остановлен вызывающим.
        public static string UpdateZapret(Settings st, Action<string> status)
        {
            st=st.Clone();string destination=st.ZapretPath;
            status(Tx("Проверка версии zapret…"));
            var rel = Latest(ZapretRepo, n => n.EndsWith(".zip", StringComparison.OrdinalIgnoreCase));
            if (rel.AssetUrl == "") return Tx("В релизе нет архива");
            string cur = ZapretVersion(st);
            if (cur != "" && rel.Tag.TrimStart('v') == cur.TrimStart('v')) return Tx("Уже последняя версия: ") + rel.Tag;
            string ex = Download(rel, status);
            string root = ex;
            // архив может содержать вложенную папку
            if (!Directory.Exists(Path.Combine(root, "bin"))) { var d = Directory.GetDirectories(ex).FirstOrDefault(x => Directory.Exists(Path.Combine(x, "bin"))); if (d != null) root = d; }
            if (!Directory.Exists(Path.Combine(root, "bin"))) return Tx("Неожиданная структура архива");
            string z = destination;
            Directory.CreateDirectory(z);
            CopyDir(Path.Combine(root, "bin"), Path.Combine(z, "bin"), null);
            CopyDir(Path.Combine(root, "lists"), Path.Combine(z, "lists"), n => !n.EndsWith("-user.txt", StringComparison.OrdinalIgnoreCase));
            foreach (var f in Directory.GetFiles(root, "*.bat")) File.Copy(f, Path.Combine(z, Path.GetFileName(f)), true);
            File.WriteAllText(Path.Combine(z, "version.txt"), rel.Tag.TrimStart('v'));
            int n2 = DpiConfigs.ImportAll(z, true);
            TryDelete(ex);
            return "zapret " + rel.Tag + Tx(" установлен") + " · " + Tx("стратегий: ") + n2;
        }

        static void CopyDir(string from, string to, Func<string, bool> filter)
        {
            if (!Directory.Exists(from)) return;
            Directory.CreateDirectory(to);
            foreach (var f in Directory.GetFiles(from))
            {
                string n = Path.GetFileName(f);
                if (filter != null && !filter(n) && File.Exists(Path.Combine(to, n))) continue;
                File.Copy(f, Path.Combine(to, n), true);
            }
            foreach (var d in Directory.GetDirectories(from)) CopyDir(d, Path.Combine(to, Path.GetFileName(d)), filter);
        }

        // false: the file is locked (the core is running in the VPN tunnel) - reported instead of an exception half-way
        static bool CopyCore(string from, string to) { try { File.Copy(from, to, true); return true; } catch (IOException) { return false; } catch (UnauthorizedAccessException) { return false; } }

        static void TryDelete(string dir) { try { Directory.Delete(Path.GetDirectoryName(dir), true); } catch { } }
    }
}
