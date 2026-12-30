// 大阪市中央卸売市場（本場）市況 CSV の解析と集計。
// Windows PowerShell 5.1 の Add-Type でも通るよう C# 5 の構文だけを使う。
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

public class Origin {
  public string Name = "", Unit = ""; public double UnitQty;
  public double?[] P = new double?[6]; // せり高・中・安, 相対高・中・安
}
public class Rec {
  public string Date, Kind, Name, Type; public double? Qty;
  public List<Origin> O = new List<Origin>();
  public string Key { get { return Kind + "|" + Name + "|" + Type; } }
}
public class MonthRec { public string Ym, Kind, Name, Type; public double? Qty, Amount, Avg; }

public static class Market {
  static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

  static List<string> Split(string line) {
    var r = new List<string>(); var sb = new StringBuilder(); bool q = false;
    foreach (char c in line) {
      if (c == '"') q = !q;
      else if (c == ',' && !q) { r.Add(sb.ToString().Trim()); sb.Length = 0; }
      else sb.Append(c);
    }
    r.Add(sb.ToString().Trim()); return r;
  }
  static double? Num(string s) {
    double v; s = s.Replace(",", "").Trim();
    if (s.Length == 0 || !double.TryParse(s, NumberStyles.Any, Inv, out v)) return null;
    return v;
  }
  static string Clean(string s) { return Regex.Replace(s, @"[\s　]", ""); }

  // 日報（種類別取扱高）
  public static List<Rec> ParseDaily(string text, string date, string kind) {
    var list = new List<Rec>(); Rec cur = null; bool body = false;
    foreach (var raw in text.Split('\n')) {
      var c = Split(raw.TrimEnd('\r'));
      if (c.Count < 14) continue;
      if (Clean(c[0]) == "品目") { body = true; continue; }
      if (c[0].StartsWith("大阪市中央卸売市場")) { body = false; continue; }
      if (!body) continue;
      if (c[0].Length > 0 && c.Skip(1).All(x => x.Length == 0)) { // 折り返した品名の続き
        if (cur != null) cur.Name += Clean(c[0]);
        continue;
      }
      if (c[0].Length > 0) {
        cur = new Rec { Date = date, Kind = kind, Name = Clean(c[0]), Type = Clean(c[1]), Qty = Num(c[5]) };
        list.Add(cur);
      }
      if (cur == null || c[6].Length == 0) continue;
      var o = new Origin { Name = Clean(c[6]), UnitQty = Num(c[7]) ?? 1, Unit = Clean(c[8]) };
      for (int i = 0; i < 6; i++) o.P[i] = Num(c[9 + i]);
      cur.O.Add(o);
    }
    // 改ページで同じ品目が繰り返されるので統合（重複登録の防止）
    var map = new Dictionary<string, Rec>(); var outp = new List<Rec>();
    foreach (var r in list) {
      Rec e;
      if (!map.TryGetValue(r.Key, out e)) { map[r.Key] = r; outp.Add(r); continue; }
      foreach (var o in r.O) if (!e.O.Any(x => x.Name == o.Name && x.Unit == o.Unit && x.UnitQty == o.UnitQty)) e.O.Add(o);
      if (e.Qty == null) e.Qty = r.Qty;
    }
    return outp;
  }

  // CSV 自身に書かれた取引日（URL の日付と食い違えば取り込まない）
  public static string DateInCsv(string text) {
    var m = Regex.Match(text, @"(\d{4})年,\s*(\d{1,2})月,\s*(\d{1,2})日");
    if (!m.Success) return "";
    return m.Groups[1].Value + "-" + int.Parse(m.Groups[2].Value).ToString("00") + "-" + int.Parse(m.Groups[3].Value).ToString("00");
  }

  public static List<MonthRec> ParseMonthly(string text, string ym, string kind) {
    var list = new List<MonthRec>(); MonthRec cur = null; bool body = false;
    foreach (var raw in text.Split('\n')) {
      var c = Split(raw.TrimEnd('\r'));
      if (c.Count < 9) continue;
      if (Clean(c[0]) == "品目") { body = true; continue; }
      if (c[0].StartsWith("【月報】") || c[0].StartsWith("大阪市")) { body = false; continue; }
      if (!body || c[0].Length == 0) continue;
      if (c.Skip(1).All(x => x.Length == 0)) { if (cur != null) cur.Name += Clean(c[0]); continue; }
      cur = new MonthRec { Ym = ym, Kind = kind, Name = Clean(c[0]), Type = Clean(c[1]), Qty = Num(c[2]), Amount = Num(c[5]), Avg = Num(c[8]) };
      list.Add(cur);
    }
    return list.GroupBy(x => x.Kind + "|" + x.Name + "|" + x.Type).Select(g => g.First()).ToList();
  }

  static string N(double? v) { return v == null ? "" : v.Value.ToString("0.##", Inv); }

  // 保存用 TSV: 日付 種類 品目 種別 数量 産地 量目 単位 せり高 せり中 せり安 相対高 相対中 相対安
  public static string ToTsv(IEnumerable<Rec> recs) {
    var sb = new StringBuilder();
    foreach (var r in recs) {
      var os = r.O.Count > 0 ? r.O : new List<Origin> { new Origin() };
      foreach (var o in os)
        sb.Append(string.Join("\t", new[] { r.Date, r.Kind, r.Name, r.Type, N(r.Qty), o.Name, N(o.UnitQty), o.Unit }.Concat(o.P.Select(N)))).Append('\n');
    }
    return sb.ToString();
  }
  public static List<Rec> FromTsv(string text) {
    var l = new List<Rec>(); Rec cur = null;
    foreach (var line in text.Split('\n')) {
      var c = line.TrimEnd('\r').Split('\t'); if (c.Length < 14) continue;
      if (cur == null || cur.Date != c[0] || cur.Key != c[1] + "|" + c[2] + "|" + c[3]) {
        cur = new Rec { Date = c[0], Kind = c[1], Name = c[2], Type = c[3], Qty = Num(c[4]) }; l.Add(cur);
      }
      if (c[5].Length == 0) continue;
      var o = new Origin { Name = c[5], UnitQty = Num(c[6]) ?? 1, Unit = c[7] };
      for (int i = 0; i < 6; i++) o.P[i] = Num(c[8 + i]);
      cur.O.Add(o);
    }
    return l;
  }
  public static string MonthTsv(IEnumerable<MonthRec> r) {
    return string.Concat(r.Select(x => string.Join("\t", new[] { x.Ym, x.Kind, x.Name, x.Type, N(x.Qty), N(x.Amount), N(x.Avg) }) + "\n"));
  }

  // 代表値: 掲載産地ごとの中値（なければ高値と安値の平均）の中央値。kg 単位の産地だけを使う。
  // off=0 せり, off=3 相対。両者は決して混ぜない。
  static double? Rep(Rec r, int off) {
    var v = new List<double>();
    foreach (var o in r.O) {
      if (o.Unit != "kg" || o.UnitQty <= 0) continue;
      double? h = o.P[off], m = o.P[off + 1], l = o.P[off + 2];
      double? x = m ?? (h != null && l != null ? (h + l) / 2 : (h ?? l));
      if (x != null) v.Add(x.Value / o.UnitQty);
    }
    if (v.Count == 0) return null;
    v.Sort(); int k = v.Count / 2;
    return Math.Round(v.Count % 2 == 1 ? v[k] : (v[k - 1] + v[k]) / 2);
  }
  static double? Edge(Rec r, int off, bool hi) {
    var v = new List<double>();
    foreach (var o in r.O) if (o.Unit == "kg" && o.UnitQty > 0)
        for (int i = off; i < off + 3; i++) if (o.P[i] != null) v.Add(o.P[i].Value / o.UnitQty);
    if (v.Count == 0) return null;
    return Math.Round(hi ? v.Max() : v.Min());
  }

  static string J(string s) { return "\"" + s.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\""; }
  static string J(double? v) { return v == null ? "null" : v.Value.ToString("0.##", Inv); }
  static string AvgN(IEnumerable<double> s) { var l = s.ToList(); return "[" + (l.Count == 0 ? "null" : J((double?)Math.Round(l.Average()))) + "," + l.Count + "]"; }
  public static string Id(string key) {
    uint h = 2166136261; foreach (byte b in Encoding.UTF8.GetBytes(key)) { h ^= b; h *= 16777619; }
    return h.ToString("x8");
  }
  class Pt { public DateTime D; public double? V, Q; }

  // 画面用 JSON を書き出す。戻り値は品目数。
  public static int Build(List<Rec> all, string monthTsv, string outDir, string fetchedAt) {
    var enc = new UTF8Encoding(false);
    Directory.CreateDirectory(Path.Combine(outDir, "series"));
    var days = all.Select(r => r.Date).Distinct().OrderBy(x => x, StringComparer.Ordinal).ToList();
    var latest = DateTime.Parse(days.Last(), Inv);
    var last10 = new HashSet<string>(days.Skip(Math.Max(0, days.Count - 10)));
    var months = new Dictionary<string, List<string[]>>();
    foreach (var line in monthTsv.Split('\n')) {
      var c = line.TrimEnd('\r').Split('\t'); if (c.Length < 7) continue;
      var k = c[1] + "|" + c[2] + "|" + c[3]; List<string[]> l;
      if (!months.TryGetValue(k, out l)) months[k] = l = new List<string[]>();
      l.Add(c);
    }
    var sum = new List<string>(); var ids = new HashSet<string>();
    foreach (var g in all.GroupBy(r => r.Key)) {
      var rs = g.OrderBy(r => r.Date, StringComparer.Ordinal).ToList(); var id = Id(g.Key);
      if (!ids.Add(id)) throw new Exception("品目IDが衝突しました: " + g.Key);
      var cut = latest.AddDays(-365).ToString("yyyy-MM-dd");
      var recent = rs.Where(r => string.CompareOrdinal(r.Date, cut) >= 0).ToList(); if (recent.Count == 0) recent = rs;
      int nS = recent.Count(r => Rep(r, 0) != null), nA = recent.Count(r => Rep(r, 3) != null);
      int off = nS > nA ? 0 : 3;
      var pts = rs.Select(r => new Pt { D = DateTime.Parse(r.Date, Inv), V = Rep(r, off), Q = r.Qty }).ToList();
      var pv = pts.Where(p => p.V != null).ToList();
      var lp = pv.LastOrDefault(); var lr = rs.Last();
      DateTime L = lp == null ? latest : lp.D;
      Func<DateTime, DateTime, IEnumerable<double>> val = (a, b) => pv.Where(p => p.D >= a && p.D <= b).Select(p => p.V.Value);
      Func<DateTime, DateTime, IEnumerable<double>> qty = (a, b) => pts.Where(p => p.D >= a && p.D <= b && p.Q != null).Select(p => p.Q.Value);
      // 過去の同時期（前後10日）
      var past = new List<string>(); var pastAll = new List<double>();
      for (int y = 1; y <= 5; y++) {
        var c0 = L.AddYears(-y); var v = val(c0.AddDays(-10), c0.AddDays(10)).ToList();
        if (v.Count == 0) continue;
        past.Add("[" + c0.Year + "," + J((double?)Math.Round(v.Average())) + "," + v.Count + "]"); pastAll.AddRange(v);
      }
      // 月別の平均日量（入荷の多い時期の判定に使う。食味の旬とは別物）
      var marketPerMonth = days.GroupBy(d => int.Parse(d.Substring(5, 2))).ToDictionary(x => x.Key, x => x.Count());
      var mq = Enumerable.Range(1, 12).Select(m => marketPerMonth.ContainsKey(m) ? (double?)Math.Round(pts.Where(p => p.D.Month == m && p.Q != null).Sum(p => p.Q.Value) / marketPerMonth[m], 1) : null).ToList();
      List<string[]> ml; if (!months.TryGetValue(g.Key, out ml)) ml = new List<string[]>();
      ml = ml.OrderBy(x => x[0], StringComparer.Ordinal).ToList();
      var prev = pv.Count > 1 ? pv[pv.Count - 2] : null;
      string name = g.First().Name; bool star = name.StartsWith("★");
      string label = Regex.Replace(name.TrimStart('★'), @"［.*$", "");
      string head = "\"id\":" + J(id) + ",\"kind\":" + g.First().Kind + ",\"name\":" + J(label) + ",\"official\":" + J(name) + ",\"type\":" + J(g.First().Type) + ",\"group\":" + (star ? "true" : "false") + ",\"method\":" + J(off == 0 ? "せり" : "相対");
      Func<Rec, string> oj = r => "[" + string.Join(",", r.O.Select(o => "[" + J(o.Name) + "," + J(o.UnitQty) + "," + J(o.Unit) + "," + string.Join(",", o.P.Select(J)) + "]")) + "]";
      sum.Add("{" + head +
        ",\"last\":" + (lp == null ? "null" : "{\"date\":" + J(lp.D.ToString("yyyy-MM-dd")) + ",\"v\":" + J(lp.V) + "}") +
        ",\"lastDate\":" + J(lr.Date) + ",\"qty\":" + J(lr.Qty) + ",\"origins\":" + oj(lr) +
        ",\"prev\":" + (prev == null ? "null" : "[" + J(prev.D.ToString("yyyy-MM-dd")) + "," + J(prev.V) + "]") +
        ",\"week\":" + AvgN(val(L.AddDays(-10), L.AddDays(-4))) +
        ",\"a30\":" + AvgN(val(L.AddDays(-30), L.AddDays(-1))) + ",\"a90\":" + AvgN(val(L.AddDays(-90), L.AddDays(-1))) +
        ",\"past\":[" + string.Join(",", past) + "],\"pastAll\":" + AvgN(pastAll) +
        ",\"q7\":" + AvgN(qty(L.AddDays(-6), L)) + ",\"qp7\":" + AvgN(qty(L.AddDays(-13), L.AddDays(-7))) +
        ",\"qly\":" + AvgN(qty(L.AddYears(-1).AddDays(-10), L.AddYears(-1).AddDays(10))) +
        ",\"seen10\":" + rs.Count(r => last10.Contains(r.Date)) + ",\"days\":" + rs.Count + ",\"days1y\":" + rs.Count(r => string.CompareOrdinal(r.Date, latest.AddDays(-365).ToString("yyyy-MM-dd")) >= 0) +
        ",\"first\":" + J(rs[0].Date) + ",\"mq\":[" + string.Join(",", mq.Select(J)) + "]" +
        ",\"spark\":[" + string.Join(",", pv.Skip(Math.Max(0, pv.Count - 20)).Select(p => J(p.V))) + "]}");
      var sb = new StringBuilder("{" + head + ",\"rows\":[");
      for (int i = 0; i < rs.Count; i++) {
        var r = rs[i]; if (i > 0) sb.Append(",\n");
        sb.Append("[" + J(r.Date) + "," + J(r.Qty) + "," + J(Rep(r, off)) + "," + J(Edge(r, off, true)) + "," + J(Edge(r, off, false)) + "," + oj(r) + "]");
      }
      sb.Append("],\"months\":[" + string.Join(",", ml.Select(x => "[" + J(x[0]) + "," + J(Num(x[4])) + "," + J(Num(x[6])) + "]")) + "]}");
      File.WriteAllText(Path.Combine(Path.Combine(outDir, "series"), id + ".json"), sb.ToString(), enc);
    }
    File.WriteAllText(Path.Combine(outDir, "summary.json"),
      "{\"market\":\"大阪市中央卸売市場 本場\",\"latest\":" + J(days.Last()) + ",\"first\":" + J(days[0]) + ",\"marketDays\":" + days.Count + ",\"fetchedAt\":" + J(fetchedAt) +
      ",\"recentDays\":[" + string.Join(",", days.Skip(Math.Max(0, days.Count - 40)).Select(J)) + "],\"items\":[\n" + string.Join(",\n", sum) + "]}", enc);
    return sum.Count;
  }
}
