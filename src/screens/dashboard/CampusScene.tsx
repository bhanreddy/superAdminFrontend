import React from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';
import { dashboardColors } from '../../constants/experienceColors';

// A fixed viewBox keeps the clock face circular and the skyline on the baseline.
const paint = {
  wall: '#FFE7BD',
  trim: '#FFFAE8',
  shade: '#D79A7F',
  stone: '#F2C699',
  roof: '#CF4A38',
  tile: '#F97852',
  eaves: '#903743',
  window: '#32526A',
  glass: '#6793A1',
  ink: '#233A52',
  pine: '#22545D',
  leaf: '#398079',
  light: '#87AA7B',
  hedge: '#153F50',
};

const arches = Array.from(
  { length: 6 },
  (_, i) => `M${i * 19} 0v-19a6 6 0 0 1 12 0V0Z`,
).join('');
const panes = Array.from(
  { length: 6 },
  (_, i) => `M${i * 19 + 1} -16h10m-5 -8v24`,
).join('');

function Wing({ right = false }: { right?: boolean }) {
  return (
    <G transform={right ? 'translate(542 0) scale(-1 1)' : 'translate(279 0)'}>
      <Path fill={paint.wall} d="M-27 106H104V187H-27Z" />
      <Path
        fill={paint.shade}
        d="M-27 106H104L93 116H-27ZM-27 144h128v4H-27Z"
      />
      <Path fill={paint.trim} d="M-31 140h135v4H-31ZM-31 178h135v5H-31Z" />
      {[139, 178].map((y) => (
        <G key={y} transform={`translate(-20 ${y})`}>
          <Path fill={paint.window} d={arches} />
          <Path stroke={paint.glass} strokeWidth="1.4" d={panes} />
        </G>
      ))}
      <Path fill={paint.roof} d="M-39 105L-21 87H86L107 105Z" />
      <Path fill={paint.tile} d="M-21 87H86L89 90H-24Z" />
      <Path fill={paint.eaves} d="M-39 105h146v4H-39ZM-39 105l18-18-6 18Z" />
      <Path fill={paint.stone} d="M-14 114h6v63h-6ZM62 114h6v63h-6Z" />
    </G>
  );
}

function Tree({
  x,
  y,
  scale,
  gold = false,
}: {
  x: number;
  y: number;
  scale: number;
  gold?: boolean;
}) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path
        fill={gold ? paint.shade : paint.pine}
        d="M-9-17Q-37-18-32-41Q-44-58-25-68Q-22-93-2-86Q15-98 23-72Q38-73 34-50Q48-31 25-22Q21-12-9-17Z"
      />
      <Path
        fill={gold ? paint.tile : paint.leaf}
        d="M-31-38Q-42-44-34-58Q-42-69-24-73Q-23-91-7-88Q7-102 18-81Q27-85 27-68Q11-68 12-55Q-8-62-11-47Q-25-53-31-38Z"
      />
      <Path
        fill={gold ? paint.wall : paint.light}
        d="M-33-65Q-31-74-24-73Q-22-90-8-88Q6-100 14-86Q4-88 2-78Q-14-83-16-70Z"
      />
      <Path
        fill={paint.hedge}
        d="M-3 0L-2-31L-18-52L-2-36L0-73L2-43L19-59L2-37L4 0Z"
      />
    </G>
  );
}

export const CampusScene = React.memo(function CampusScene({
  width,
  compact,
}: {
  width: number;
  compact: boolean;
}) {
  const { isDark } = useTheme();
  const sky = dashboardColors[isDark ? 'dark' : 'light'];
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        pointerEvents: 'none',
        position: 'absolute',
        right: compact ? -width * 0.12 : 0,
        bottom: -1,
        width,
        height: Math.round(width / 4.1),
      }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 820 200"
        preserveAspectRatio="xMaxYMax slice"
        aria-hidden
      >
        <Defs>
          <LinearGradient id="campus-dawn" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0" stopColor={sky.sky} />
            <Stop offset="1" stopColor={sky.horizon} />
          </LinearGradient>
          <LinearGradient id="campus-haze" x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0" stopColor={sky.sky} />
            <Stop offset="1" stopColor={sky.sky} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M0 0H820V200H0Z" fill="url(#campus-dawn)" />
        <Circle cx="301" cy="97" r="65" fill={sky.sun} opacity={0.14} />
        <Circle cx="301" cy="97" r="49" fill={sky.sun} />
        <Path
          fill={sky.cloud}
          d="M109 82q8-6 30-6q8-12 23-9q20-27 43-1q13-3 21 8q22-2 27 6ZM575 49q6-8 35-7q7-12 25-8q22-26 41 0q15-5 19 6q25-1 41 9ZM352 101q12-10 35-7q17-24 37-7q19-3 23 8l41 6Z"
        />
        <Path
          fill={sky.ridge}
          d="M0 172Q76 138 145 135L212 114L267 132L327 99L385 114L450 84L564 148L728 82L820 112V200H0Z"
        />
        <Path
          fill={sky.hills}
          d="M0 186Q89 167 162 148T327 137Q377 127 440 148L820 99V200H0Z"
        />
        <Path
          stroke={isDark ? sky.sun : paint.window}
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
          d="M222 44q8-1 12 6q3-10 13-12M256 60q5-1 9 4q1-6 8-8M390 44q6 0 9 5q1-6 8-8M675 70q6 0 8 4q2-6 9-8"
        />
        <G transform="translate(126 0)">
          <Tree x={116} y={197} scale={0.53} />
          <Tree x={166} y={193} scale={0.86} />
          <Tree x={576} y={184} scale={1.08} gold />
          <Wing />
          <Wing right />
          <Path d="M245 185H574" stroke={paint.shade} strokeWidth={4} />
          {/* Belltower and shaded return */}
          <Path fill={paint.shade} d="M377 66h72v113h-72Z" />
          <Path fill={paint.wall} d="M377 66h61v112h-61Z" />
          <Path fill={paint.stone} d="M375 63h73v10h-73Z" />
          <Path fill={paint.roof} d="M366 65l41-39 49 39Z" />
          <Path fill={paint.eaves} d="M407 26l49 39h-15ZM366 65h90v4h-90Z" />
          <Path fill={paint.tile} d="M366 65l41-39-26 39Z" />
          <Path stroke={paint.ink} strokeWidth={2} d="M407 29V8" />
          <Path fill={paint.roof} d="M408 9q16-5 31 2l-7 5 7 5q-16-5-31 0Z" />
          <Circle
            cx={407}
            cy={84}
            r={11}
            fill={paint.trim}
            stroke={paint.eaves}
            strokeWidth={3}
          />
          <Path
            d="M407 77v7l6 2"
            stroke={paint.ink}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
          />
          {/* Portico, columns, entry and steps */}
          <Path fill={paint.window} d="M361 127h95v59h-95Z" />
          <Path fill={paint.ink} d="M391 183v-28a16 16 0 0 1 32 0v28Z" />
          <Path
            stroke={paint.glass}
            strokeWidth={2}
            d="M407 142v39m-14-24h28"
          />
          <Path fill={paint.wall} d="M348 132l59-28 59 28v6H348Z" />
          <Path fill={paint.shade} d="M362 129l45-19 45 19Z" />
          <Path fill={paint.eaves} d="M342 130l65-31 65 31-3 4-62-29-62 29Z" />
          <Path fill={paint.trim} d="M343 132h128v5H343Z" />
          {[357, 381, 425, 449].map((x) => (
            <Path
              key={x}
              fill={paint.wall}
              d={`M${x} 138h10v4h-2v34h2v5h-10v-5h2v-34h-2Z`}
            />
          ))}
          <Path fill={paint.stone} d="M346 181h122v5H346ZM340 187h134v5H340Z" />
          <Path d="M364 184h87l-16 5h-75Z" fill={paint.shade} />
          <Tree x={223} y={195} scale={1.24} />
          <Tree x={299} y={190} scale={0.61} gold />
          <Tree x={523} y={192} scale={0.77} />
          <Tree x={634} y={201} scale={1.63} />
          <Tree x={693} y={208} scale={1.08} />
          <Path
            fill={paint.leaf}
            d="M-80 200Q6 159 85 179Q116 142 148 171Q175 165 181 184Q249 165 269 177Q321 162 341 190L491 192Q514 137 580 177Q654 145 710 180V200Z"
          />
          <Path
            fill={paint.pine}
            d="M8 200Q78 166 127 187Q157 157 198 181Q226 163 264 185Q282 174 300 182L374 191H448L495 182Q528 174 554 184Q604 155 634 178Q666 160 702 164V200Z"
          />
          <Path
            fill={paint.hedge}
            d="M142 200Q170 185 207 191Q232 175 260 191Q304 187 333 196H493Q533 186 569 190Q621 171 644 190L695 174V200Z"
          />
          <Path fill={paint.wall} d="M367 191h81l33 9H336Z" />
        </G>
        {isDark && <Path fill={sky.sky} opacity={0.26} d="M0 0H820V200H0Z" />}
        <Path fill="url(#campus-haze)" d="M0 0H306V200H0Z" />
      </Svg>
    </View>
  );
});
