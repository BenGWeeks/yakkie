import { Text, View } from "react-native";
import { ArrowRight } from "lucide-react-native";

export function LanguagePair({
  from,
  to,
  color,
}: {
  from: string;
  to: string;
  color: string;
}) {
  const style = { color, fontSize: 12, flexShrink: 1 };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Text style={style}>{from}</Text>
      <ArrowRight size={14} color={color} />
      <Text style={style}>{to}</Text>
    </View>
  );
}
