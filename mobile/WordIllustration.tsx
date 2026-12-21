import { Circle, Ellipse, Path, Rect, G } from "react-native-svg";
const gold = "url(#face)",
  fire = "url(#mane)",
  ivory = "#fff0bc",
  mint = "#8bdd94",
  navy = "#09162a",
  red = "#ed500e",
  amber = "#ffb324";
function Smile({ x, y }: { x: number; y: number }) {
  return (
    <G
      transform={`translate(${x} ${y})`}
      stroke={navy}
      strokeWidth={4}
      strokeLinecap="round"
      fill="none"
    >
      <Path d="M-20 0q5 -8 10 0 M10 0q5 -8 10 0 M-5 6q5 7 10 0" />
    </G>
  );
}

function Leaf() {
  return <Path fill={mint} d="M104 73Q89 27 151 29Q142 75 104 73" />;
}

function Friend({
  x,
  y,
  child = false,
}: {
  x: number;
  y: number;
  child?: boolean;
}) {
  return (
    <G transform={`translate(${x} ${y}) scale(${child ? 0.73 : 1})`}>
      <Path fill={child ? mint : fire} d="M-42 65Q-43 11 0 11Q43 11 42 65Z" />
      <Circle r={38} fill="#b13e15" />
      <Circle cy={6} r={32} fill={gold} />
      <Smile x={0} y={7} />
      <Path
        fill="#b13e15"
        d="M-35 1Q-10 3 1 -17Q12 -3 34 -3Q28 -32 0 -32Q-29 -32 -35 1"
      />
    </G>
  );
}

export function WordIllustration({ id }: { id: number }) {
  switch (id) {
    case 1:
      return (
        <G>
          <Path
            fill="#3acbd5"
            d="M105 29C97 58 42 104 46 141A59 59 0 0 0 164 137C165 103 118 64 105 29"
          />
          <Path fill="#b0fbed" d="M99 65Q56 111 58 139Q71 150 74 122Z" />
          <Smile x={110} y={136} />
        </G>
      );
    case 2:
      return (
        <G transform="rotate(-30 100 120)">
          <Rect x={22} y={76} width={168} height={96} rx={48} fill={fire} />
          {[65, 103, 141].map((x) => (
            <Path
              key={x}
              fill={ivory}
              d={`M${x} 76q0 25 24 36q-5 -23 -14 -36`}
            />
          ))}
          <Smile x={104} y={139} />
        </G>
      );
    case 3:
    case 6:
      return (
        <G>
          <Path
            stroke={ivory}
            strokeWidth={7}
            strokeLinecap="round"
            fill="none"
            d="M80 77c-20 -16 13 -24 0 -39M110 72c-20 -16 13 -24 0 -39"
          />
          {id === 6 && (
            <Circle
              cx={151}
              cy={131}
              r={27}
              stroke={amber}
              strokeWidth={14}
              fill="none"
            />
          )}
          <Path
            fill={gold}
            d={
              id === 3
                ? "M29 104Q41 212 103 186Q160 210 179 104Z"
                : "M39 104L51 164Q54 192 97 192Q138 192 141 164L153 104Z"
            }
          />
          <Ellipse
            cx={id === 3 ? 104 : 96}
            cy={104}
            rx={id === 3 ? 75 : 57}
            ry={17}
            fill={ivory}
          />
          <Ellipse
            cx={id === 3 ? 104 : 96}
            cy={106}
            rx={id === 3 ? 68 : 50}
            ry={12}
            fill={id === 3 ? red : "#632515"}
          />
          <Smile x={98} y={145} />
        </G>
      );
    case 4:
      return (
        <G>
          <Leaf />
          <Path
            d="M105 95Q103 54 78 40"
            stroke="#c36721"
            strokeWidth={9}
            fill="none"
          />
          <Path
            fill={fire}
            d="M106 82C1 29 48 221 105 186C167 218 211 38 106 82"
          />
          <Ellipse cx={71} cy={106} rx={9} ry={14} fill={ivory} />
          <Smile x={105} y={132} />
        </G>
      );
    case 5:
    case 21:
    case 24:
    case 29:
      return (
        <G>
          <Circle cx={102} cy={120} r={76} fill={gold} />
          <Circle cx={102} cy={120} r={60} fill={ivory} />
          {id === 21 ? (
            <G>
              <Circle cx={100} cy={118} r={34} fill={gold} />
              <Smile x={100} y={118} />
            </G>
          ) : id === 24 ? (
            <Smile x={100} y={118} />
          ) : id === 5 ? (
            <G>
              <Path d="M50 139Q95 33 154 139Z" fill={fire} />
              <Circle cx={100} cy={84} r={10} fill={mint} />
              <Smile x={101} y={119} />
            </G>
          ) : (
            <G>
              <Rect x={51} y={96} width={102} height={56} rx={22} fill={fire} />
              <Path fill={mint} d="M48 121H157L139 135H62Z" />
              <Path fill={gold} d="M51 120Q99 31 153 120Z" />
            </G>
          )}
        </G>
      );
    case 7:
      return (
        <G>
          <Path
            stroke={red}
            strokeWidth={16}
            d="M55 95V184M150 95V184M86 88V153M120 88V153"
          />
          <Rect x={23} y={72} width={157} height={45} rx={16} fill={gold} />
          <Smile x={100} y={95} />
        </G>
      );
    case 8:
    case 18:
      return (
        <G>
          <Path fill="#60d7e0" d="M39 64H168L150 184H57Z" />
          <Path
            fill={id === 8 ? ivory : "#18a4bd"}
            d="M51 98Q91 86 157 98L144 176H64Z"
          />
          <Ellipse cx={104} cy={64} rx={65} ry={12} fill={ivory} />
          <Smile x={104} y={130} />
        </G>
      );
    case 9:
    case 10:
      return (
        <G>
          <Friend x={65} y={103} />
          <Friend x={141} y={93} />
          {id === 9 && <Friend x={104} y={145} child />}
        </G>
      );
    case 11:
    case 19:
      return (
        <G>
          <Path stroke={mint} strokeWidth={10} d="M106 103V189" />
          <Path
            fill={mint}
            d="M106 185Q53 178 42 141Q95 136 106 185M106 174Q126 132 167 144Q142 178 106 174"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <Ellipse
              key={i}
              cx={106}
              cy={57}
              rx={20}
              ry={28}
              fill={i % 2 ? amber : red}
              transform={`rotate(${45 * i} 106 94)`}
            />
          ))}
          <Circle cx={106} cy={94} r={34} fill={gold} />
          <Smile x={106} y={94} />
          {id === 11 && <Path fill="#55bf85" d="M12 218Q56 155 190 185V218Z" />}
        </G>
      );
    case 12:
    case 26:
    case 30:
      return (
        <G transform="rotate(24 100 120)">
          <Rect x={91} y={90} width={22} height={112} rx={11} fill={fire} />
          {id === 12 ? (
            <Ellipse cx={102} cy={77} rx={34} ry={47} fill={gold} />
          ) : (
            <Path
              fill={gold}
              d={
                id === 26
                  ? "M69 38H80V83H96V38H108V83H124V38H135V97Q102 143 69 97Z"
                  : "M85 120Q52 46 114 31V120Z"
              }
            />
          )}
        </G>
      );
    case 13:
    case 15:
    case 27:
      return (
        <G>
          {id === 15 ? (
            <Path fill={red} d="M125 120L185 71Q162 120 185 174Z" />
          ) : (
            <Path
              fill={amber}
              stroke={amber}
              strokeWidth={6}
              d="M51 83L13 102L51 108M78 153V191H61M123 158V191H104"
            />
          )}
          {id === 27 && (
            <Path fill={red} d="M55 82Q22 20 72 41Q105 4 105 72Z" />
          )}
          <Ellipse
            cx={94}
            cy={118}
            rx={65}
            ry={id === 15 ? 47 : 60}
            fill={id === 27 ? ivory : gold}
          />
          <Path fill={fire} d="M90 119Q102 82 164 121Q113 178 90 119" />
          <Circle cx={59} cy={105} r={7} fill={navy} />
          <Circle cx={61} cy={103} r={2} fill="white" />
        </G>
      );
    case 14:
    case 23:
      return (
        <G>
          <Path fill={fire} d="M32 112L164 72V160L32 187Z" />
          <Path fill={ivory} d="M32 112L97 62L164 72Z" />
          {id === 14 && (
            <G fill={red}>
              <Circle cx={55} cy={135} r={10} />
              <Circle cx={132} cy={104} r={9} />
              <Circle cx={146} cy={143} r={12} />
            </G>
          )}
          <Smile x={99} y={132} />
        </G>
      );
    case 16:
    case 25:
      return (
        <G>
          <Rect
            x={49}
            y={74}
            width={112}
            height={115}
            rx={25}
            fill={id === 16 ? ivory : fire}
          />
          <Rect x={54} y={47} width={102} height={41} rx={11} fill={gold} />
          <Smile x={105} y={141} />
          {[80, 105, 130].map((x) => (
            <Circle key={x} cx={x} cy={63} r={4} fill={navy} />
          ))}
        </G>
      );
    case 17:
      return (
        <G>
          <Rect x={39} y={91} width={134} height={91} rx={14} fill={fire} />
          <Rect x={39} y={130} width={134} height={14} fill={ivory} />
          <Rect x={32} y={80} width={148} height={40} rx={19} fill={ivory} />
          <Circle cx={105} cy={65} r={19} fill={red} />
          <Smile x={105} y={101} />
        </G>
      );
    case 20:
      return (
        <G>
          <Path
            fill={fire}
            d="M105 189C-49 92 75 10 105 80C138 10 250 92 105 189"
          />
          <Smile x={105} y={114} />
        </G>
      );
    case 22:
      return (
        <G>
          <Path fill={gold} d="M47 97H163V183H47Z" />
          <Path fill={red} d="M20 106L105 28L186 106Z" />
          <Smile x={105} y={129} />
          <Path fill={ivory} d="M90 183V152H120V183Z" />
        </G>
      );
    case 28:
      return (
        <G>
          <Leaf />
          {[
            [105, 174],
            [80, 133],
            [130, 133],
            [54, 95],
            [154, 95],
            [104, 91],
          ].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={28} fill={fire} />
          ))}
          <Smile x={104} y={91} />
        </G>
      );
    default:
      return null;
  }
}
