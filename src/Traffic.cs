using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace NetProbe
{
    internal struct TrafficBytes
    {
        internal readonly long Down, Up;
        internal TrafficBytes(long down, long up) { Down = down; Up = up; }
        internal TrafficBytes Delta(TrafficBytes before)
        {
            return new TrafficBytes(Math.Max(0, Down - before.Down), Math.Max(0, Up - before.Up));
        }
        internal TrafficBytes Add(TrafficBytes other) { return new TrafficBytes(Down + other.Down, Up + other.Up); }
    }

    internal static class TrafficMetrics
    {
        internal static int ReservePort()
        {
            var listener = new TcpListener(IPAddress.Loopback, 0);
            try { listener.Start(); return ((IPEndPoint)listener.LocalEndpoint).Port; }
            catch (SocketException) { return 0; }
            finally { listener.Stop(); }
        }

        internal static int ReadPort(string path)
        {
            try
            {
                var config = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, object>>(File.ReadAllText(path));
                if (config.TryGetValue("metrics", out var value) && value is Dictionary<string, object> metrics
                    && metrics.TryGetValue("listen", out var address) && IPEndPointFromLoopback(Convert.ToString(address), out int port))
                    return port;
            }
            catch { }
            return 0;
        }

        static bool IPEndPointFromLoopback(string address, out int port)
        {
            port = 0;
            return address != null && address.StartsWith("127.0.0.1:", StringComparison.Ordinal)
                && int.TryParse(address.Substring(10), out port) && port > 0 && port <= 65535;
        }

        internal static TrafficBytes Parse(string json)
        {
            var root = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
            var stats = (Dictionary<string, object>)root["stats"];
            var outbounds = (Dictionary<string, object>)stats["outbound"];
            if (!outbounds.TryGetValue("proxy", out var proxy)) return default;
            var values = (Dictionary<string, object>)proxy;
            return new TrafficBytes(values.TryGetValue("downlink", out var down) ? Convert.ToInt64(down) : 0,
                values.TryGetValue("uplink", out var up) ? Convert.ToInt64(up) : 0);
        }

        internal static TrafficBytes? Read(int port)
        {
            if (port == 0) return null;
            try
            {
                var request = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/debug/vars");
                request.Proxy = null;
                request.AllowAutoRedirect = false;
                request.Timeout = request.ReadWriteTimeout = 1000;
                using (var response = request.GetResponse())
                using (var reader = new StreamReader(response.GetResponseStream()))
                {
                    var buffer = new char[32768];
                    int count = reader.ReadBlock(buffer, 0, buffer.Length);
                    return count < buffer.Length ? (TrafficBytes?)Parse(new string(buffer, 0, count)) : null;
                }
            }
            catch { return null; }
        }
    }

    internal sealed class TrafficTotals
    {
        const int CheckpointSeconds = 15;
        readonly object stateLock = new object(), fileLock = new object();
        readonly string file;
        TrafficBytes vpn, direct;
        Tuple<string, TrafficBytes> previousPhysical;
        TrafficBytes? previousVpn;
        string previousRoute;
        volatile bool loaded;
        int revision;
        long sequence, persistedSequence = -1;
        DateTime savedAt;

        internal TrafficTotals(string file) { this.file = file; }
        internal int Revision { get { return Volatile.Read(ref revision); } }
        internal Tuple<TrafficBytes, TrafficBytes> Snapshot()
        {
            lock (stateLock) return Tuple.Create(vpn, direct);
        }

        void Load()
        {
            if (loaded) return;
            long[] values = null;
            try
            {
                values = File.ReadAllText(file).Split('|').Select(s => long.Parse(s, CultureInfo.InvariantCulture)).ToArray();
            }
            catch { }
            lock (stateLock)
            {
                if (loaded) return;
                if (values?.Length == 4 && values.All(v => v >= 0))
                {
                    vpn = new TrafficBytes(values[0], values[1]);
                    direct = new TrafficBytes(values[2], values[3]);
                }
                loaded = true;
            }
        }

        internal void Observe(int generation, Tuple<string, TrafficBytes> physical, string route, TrafficBytes? tunnel)
        {
            Load();
            lock (stateLock)
            {
                if (generation != revision) return;
                bool sameRoute = route == previousRoute;
                bool sameAdapter = physical != null && previousPhysical != null && physical.Item1 == previousPhysical.Item1;
                // Hold the baseline through a temporary metrics failure; the next valid sample can catch up.
                if (!sameRoute || route == "" || tunnel.HasValue)
                {
                    var vpnDelta = sameRoute && previousVpn.HasValue && tunnel.HasValue ? tunnel.Value.Delta(previousVpn.Value) : default;
                    var directDelta = sameRoute && sameAdapter && (route == "" || previousVpn.HasValue && tunnel.HasValue)
                        ? physical.Item2.Delta(previousPhysical.Item2).Delta(vpnDelta) : default;
                    vpn = vpn.Add(vpnDelta);
                    direct = direct.Add(directDelta);
                    previousRoute = route;
                    previousPhysical = physical;
                    previousVpn = tunnel;
                    if (vpnDelta.Down != 0 || vpnDelta.Up != 0 || directDelta.Down != 0 || directDelta.Up != 0) sequence++;
                }
            }
            if ((DateTime.UtcNow - savedAt).TotalSeconds >= CheckpointSeconds) Save();
        }

        internal void Reset()
        {
            lock (stateLock)
            {
                Interlocked.Increment(ref revision);
                loaded = true;
                vpn = direct = default;
                previousPhysical = null;
                previousVpn = null;
                previousRoute = null;
                sequence++;
            }
            ThreadPool.QueueUserWorkItem(_ => Save());
        }

        internal void Save()
        {
            lock (fileLock)
            {
                long version;
                string text;
                lock (stateLock)
                {
                    if (!loaded || sequence == persistedSequence) return;
                    version = sequence;
                    text = string.Join("|", new[]{vpn.Down,vpn.Up,direct.Down,direct.Up}.Select(v=>v.ToString(CultureInfo.InvariantCulture)));
                }
                try
                {
                    SafeFile.WriteAllText(file, text, Encoding.UTF8);
                    persistedSequence = version;
                    savedAt = DateTime.UtcNow;
                }
                catch { }
            }
        }
    }
}
