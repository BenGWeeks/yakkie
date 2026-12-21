const variants = [
  { provider: ".WordWidget", label: "Midnight", suffix: "" },
  {
    provider: ".LimeWordWidget",
    label: "Lime",
    suffix: "_lime",
    surface: "#9dff0a",
  },
  {
    provider: ".PaperWordWidget",
    label: "Paper",
    suffix: "_paper",
    surface: "#f8fafc",
  },
];
function themed(xml, { suffix, surface }) {
  if (!suffix) return xml;
  const result = xml
    .replaceAll("@drawable/yak_", "@drawable/variant_")
    .replace(/@drawable\/variant_(\w+)/g, "@drawable/yak_$1" + suffix)
    .replaceAll("@layout/yak_widget", "@layout/yak_widget" + suffix)
    .replaceAll("#020617", surface)
    .replaceAll("#1e293b", "#18020617")
    .replaceAll("#0f172a", "#66ffffff")
    .replaceAll("#94a3b8", "#334155");
  if (xml.includes("<vector") && xml.includes("#0f172a"))
    return xml.replaceAll(
      "#0f172a",
      suffix === "_lime" ? "#9dff0a" : "#0f172a",
    );
  if (xml.includes('android:shape="oval"'))
    return xml.replaceAll(
      "#9dff0a",
      suffix === "_lime" ? "#0f172a" : "#9dff0a",
    );
  return result
    .replaceAll('android:textColor="#f8fafc"', 'android:textColor="#0f172a"')
    .replaceAll('android:textColor="#9dff0a"', 'android:textColor="#0f172a"');
}
module.exports = { variants, themed };
