import React from "react";
import { View, StyleSheet } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

interface Segment {
  value: number;
  color: string;
}

interface RingChartProps {
  segments: Segment[];
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
}

export function RingChart({ segments, size = 180, strokeWidth = 14, children }: RingChartProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  let cumulativeOffset = 0;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#E8ECF0"
          strokeWidth={strokeWidth}
        />
        <G rotation={-90} origin={`${center}, ${center}`}>
          {segments.map((segment, index) => {
            const percentage = total > 0 ? segment.value / total : 0;
            const strokeDasharray = circumference;
            const strokeDashoffset = circumference * (1 - percentage);
            const rotation = (cumulativeOffset / total) * 360;
            cumulativeOffset += segment.value;

            if (percentage <= 0) return null;

            return (
              <Circle
                key={index}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${strokeDasharray}`}
                strokeDashoffset={`${strokeDashoffset}`}
                strokeLinecap="round"
                rotation={rotation}
                origin={`${center}, ${center}`}
              />
            );
          })}
        </G>
      </Svg>
      {children && (
        <View style={styles.center}>
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
