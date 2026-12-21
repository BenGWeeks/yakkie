import Svg, {
  Circle,
  Path,
  Defs,
  LinearGradient,
  Stop,
  G,
} from "react-native-svg";
import {
  Droplets,
  Croissant,
  Soup,
  Apple,
  Utensils,
  Coffee,
  Armchair,
  Milk,
  Users,
  Handshake,
  Flower2,
  Bird,
  Fish,
  Bean,
  Cake,
  GlassWater,
  Flower,
  Heart,
  Sunrise,
  House,
  Package,
  Disc,
  Hexagon,
  Drumstick,
  Grape,
  UtensilsCrossed,
} from "lucide-react-native";

const symbols = [
  Heart,
  Droplets,
  Croissant,
  Soup,
  Apple,
  Utensils,
  Coffee,
  Armchair,
  Milk,
  Users,
  Handshake,
  Flower2,
  Utensils,
  Bird,
  Package,
  Fish,
  Bean,
  Cake,
  GlassWater,
  Flower,
  Heart,
  Sunrise,
  House,
  Package,
  Disc,
  Hexagon,
  Utensils,
  Drumstick,
  Grape,
  UtensilsCrossed,
  Utensils,
];
export function DailyArt({ id }: { id: number }) {
  const Symbol = symbols[id];
  return (
    <Svg
      viewBox="0 0 190 218"
      width="100%"
      height="100%"
      preserveAspectRatio="xMaxYMax meet"
    >
      <Defs>
        <LinearGradient id="mane" x1="0%" y1="0%" x2="68%" y2="100%">
          <Stop offset="0%" stopColor="#ffd72d" />
          <Stop offset="55%" stopColor="#ff8a0a" />
          <Stop offset="100%" stopColor="#b8330d" />
        </LinearGradient>
        <LinearGradient id="face" x1="12%" y1="20%" x2="80%" y2="100%">
          <Stop offset="0%" stopColor="#ffdc47" />
          <Stop offset="100%" stopColor="#ff9825" />
        </LinearGradient>
      </Defs>
      <Path
        fill="#ffd834"
        d="M24 22L27 34L38 38L27 42L24 54L21 42L10 38L21 34Z M49 56L51 63L57 65L51 67L49 74L47 67L41 65L47 63Z"
      />
      {id === 0 ? (
        <G>
          <Path
            fill="url(#mane)"
            d="M80 75Q49 35 133 6Q123 14 122 26Q175 21 201 64V234H30Q69 206 73 164Z"
          />
          <Path
            fill="#f6680a"
            d="M84 85Q105 1 196 49V224H48C108 167 38 161 84 85Z"
          />
          <Path
            fill="#bc360c"
            d="M104 93C99 44 161 38 200 74V228H88Q147 162 104 93Z"
          />
          <Path
            fill="#ef530b"
            d="M117 92Q157 53 202 99V224H114Q161 171 117 92Z"
          />
          <Path
            fill="#9d2c11"
            d="M128 97Q173 82 207 133L205 220H130Q194 149 128 97Z"
          />
          <Path
            fill="#fe8b0b"
            d="M106 97C181 86 201 167 183 194Q187 117 106 97Z"
          />
          <Path fill="#fba810" d="M106 78Q162 110 136 171Q142 129 103 109Z" />
          <Circle cx="113" cy="74" r="26" fill="#ffbb29" />
          <Circle cx="114" cy="75" r="15" fill="#b94413" />
          <Path
            fill="url(#face)"
            d="M25 96C43 67 49 43 85 53C123 64 108 127 139 128C122 148 84 170 80 206Q62 192 75 137L37 145Z"
          />
          <Path
            fill="#ffdb62"
            d="M35 87C4 88 0 126 24 137Q24 159 59 156Q69 154 81 143Q55 142 54 126C82 116 62 82 35 87Z"
          />
          <Path
            fill="#fff0b6"
            d="M24 132Q39 140 55 125Q53 145 81 143Q74 156 53 157Q28 159 24 132Z"
          />
          <Path
            fill="#0b1830"
            d="M4 96Q3 90 19 90Q34 90 30 98Q24 109 18 108Q9 105 4 96"
          />
          <Path
            d="M47 84Q58 68 72 84"
            fill="none"
            stroke="#09162a"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <Path
            d="M18 106Q16 127 28 132Q42 138 54 126"
            fill="none"
            stroke="#0b1830"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <G fill="#994411">
            <Circle cx="32" cy="111" r="2" />
            <Circle cx="40" cy="115" r="2" />
            <Circle cx="31" cy="120" r="2" />
          </G>
          <Path
            fill="#ffbc0e"
            d="M61 147Q90 140 77 108C104 169 43 166 17 209Q17 170 61 147"
          />
          <Path
            fill="#ff7608"
            d="M15 220Q28 188 63 169Q91 153 84 132Q105 173 74 220Z"
          />
          <Path
            fill="#dc430a"
            d="M42 220Q52 198 79 181Q109 158 107 121Q122 175 87 220Z"
          />
          <Path
            fill="#ff8609"
            d="M80 220Q132 171 119 134C150 193 96 204 106 220Z"
          />
        </G>
      ) : (
        <G>
          <Circle cx="115" cy="128" r="88" fill="#00505e" />
          <Circle cx="110" cy="121" r="70" fill="url(#mane)" />
          <Circle cx="105" cy="116" r="58" fill="#ffe896" />
          <G transform="translate(68 79)">
            <Symbol size={74} strokeWidth={1.8} color="#51280a" />
          </G>
        </G>
      )}
    </Svg>
  );
}
