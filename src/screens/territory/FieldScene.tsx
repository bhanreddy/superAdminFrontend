import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Circle, G, Defs, Stop, LinearGradient } from 'react-native-svg';
import { useTheme } from '../../contexts/ThemeContext';
import { dashboardColors } from '../../constants/experienceColors';

// The route is decorative. Actual travel distances always come from the trip service.
export function FieldScene({ width }: { width: number }) {
  const { isDark } = useTheme();
  const p = dashboardColors[isDark ? 'dark' : 'light'];
  return (
    <View
      pointerEvents="none"
      aria-hidden
      style={{ position: 'absolute', right: 0, bottom: 0, width, height: width / 3.6 }}
    >
      <Svg viewBox="0 0 540 150" width="100%" height="100%">
        <Defs>
          <LinearGradient id="field-fade" x1="0%" x2="100%" y1="0%" y2="0%">
            <Stop offset="0" stopColor={p.sky} />
            <Stop offset=".38" stopColor={p.sky} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Circle cx={306} cy={72} r={57} fill={p.sun} opacity={0.13} />
        <Circle cx={306} cy={72} r={43} fill={p.sun} />
        <Path
          fill={p.cloud}
          d="M55 65q10-6 24-5q16-22 35-8q24-8 36 12ZM372 34q8-7 20-7q9-18 23-9q6-9 19-6q18 6 19 15q20 1 28 7Z"
        />
        <Path fill={p.ridge} d="M0 119L95 73 129 80 203 49 262 91 370 52 444 78 540 25V150H0Z" />
        <Path fill={isDark ? '#345559' : '#9db69a'} d="M0 131Q134 49 263 110Q419 116 540 64V150H0Z" />
        <Path fill="#3E8176" d="M0 144Q214 93 313 111Q435 71 540 103V150H0Z" />
        <Path fill="#235255" d="M85 150Q260 105 371 140Q493 106 540 114V150Z" />
        <Path
          fill="none"
          stroke="#FFF0D4"
          strokeWidth="7"
          strokeLinecap="round"
          d="M100 136Q167 119 230 128T343 119Q349 109 298 107T306 98L420 90"
        />
        <Path
          fill="none"
          stroke="#B57554"
          strokeWidth="1.8"
          strokeDasharray="6 6"
          d="M100 136Q167 119 230 128T343 119Q349 109 298 107T306 98L420 90"
        />
        <G transform="translate(384 46)">
          <Path fill="#FFDFAD" d="M0 18H90V48H0Z" />
          <Path fill="#CA5944" d="M-5 18L5 6H85L95 18Z" />
          <Path fill="#FFF3D3" d="M31 48V9L45-2 59 9V48Z" />
          <Path fill="#A23436" d="M25 12L45-5 65 12 60 13 45 2 30 13Z" />
          <Path fill="#234253" d="M37 48V36a8 8 0 0 1 16 0V48Z" />
          {[6, 17, 66, 77].map((x) => (
            <Path key={x} fill="#436679" d={`M${x} 24h7v8h-7ZM${x} 36h7v8h-7Z`} />
          ))}
          <Circle cx={45} cy={17} r={6} fill="#D79043" />
        </G>
        {[168, 490, 511, 367].map((x, i) => (
          <G key={x} transform={`translate(${x} ${[108, 104, 101, 102][i]})`}>
            <Path fill="#173F47" d="M-2 0V-31H2V0Z" />
            <Circle cy={-23} r={16} fill={i % 2 ? '#215951' : '#367767'} />
          </G>
        ))}
        <Path
          fill="#B52E35"
          stroke="#FFF3DE"
          strokeWidth={3}
          d="M211 115C205 104 187 86 187 70a24 24 0 1 1 48 0C235 86 217 104 211 115Z"
        />
        <Circle cx={211} cy={70} r={9} fill="#FFF6DF" />
        <Path fill="url(#field-fade)" d="M0 0H540V150H0Z" />
      </Svg>
    </View>
  );
}
