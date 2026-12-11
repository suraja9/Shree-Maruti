import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { formatCompactINR, formatINR } from '../../utils/money';

// More than 12 months makes the points and labels overlap on a phone screen.
const MAX_MONTHS = 12;

export function RevenueTrendChart({ data: allData = [], title = 'Monthly Invoiced Revenue' }) {
  const data = allData.slice(-MAX_MONTHS);
  const [width, setWidth] = useState(300);
  const height = 175;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const chartW = Math.max(120, width - padL - padR);
  const chartH = height - padT - padB;

  const maxVal = Math.max(...data.map((d) => d.revenue || 0), 1000);
  const latestPoint = data.length > 0 ? data[data.length - 1] : null;
  const points = data.map((d, idx) => {
    const x =
      data.length <= 1
        ? padL + chartW / 2
        : padL + (idx / (data.length - 1)) * chartW;
    const y = padT + chartH - ((d.revenue || 0) / maxVal) * chartH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : '';

  return (
    <View
      style={[styles.card, shadows.card]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 32)}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        {latestPoint ? (
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              {latestPoint.label}: {formatCompactINR(latestPoint.revenue)}
            </Text>
          </View>
        ) : null}
      </View>

      {data.length === 0 ? (
        <Text style={styles.empty}>No monthly data available</Text>
      ) : (
        <Svg width={width} height={height}>
          {[0, 0.5, 1].map((ratio) => {
            const y = padT + chartH * (1 - ratio);
            return (
              <Line
                key={`grid-${ratio}`}
                x1={padL}
                y1={y}
                x2={padL + chartW}
                y2={y}
                stroke={colors.border}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}
          {[0, 0.5, 1].map((ratio) => {
            const y = padT + chartH * (1 - ratio);
            const label = formatCompactINR(maxVal * ratio);
            return (
              <SvgText
                key={`lbl-${ratio}`}
                x={padL - 6}
                y={y + 4}
                fontSize={10}
                fill={colors.secondaryText}
                textAnchor="end"
              >
                {label}
              </SvgText>
            );
          })}
          {areaPath ? <Path d={areaPath} fill={colors.primarySoft} opacity={0.85} /> : null}
          {linePath ? (
            <Path d={linePath} fill="none" stroke={colors.primary} strokeWidth={2.5} />
          ) : null}
          {points.map((p, idx) => (
            <Circle
              key={p.monthKey || p.label}
              cx={p.x}
              cy={p.y}
              r={idx === points.length - 1 ? 5 : 4}
              fill={idx === points.length - 1 ? colors.brandRed : colors.surface}
              stroke={idx === points.length - 1 ? colors.surface : colors.primary}
              strokeWidth={2}
            />
          ))}
          {points.map((p) => (
            <SvgText
              key={`x-${p.monthKey || p.label}`}
              x={p.x}
              y={height - 8}
              fontSize={10}
              fill={colors.secondaryText}
              textAnchor="middle"
            >
              {p.label}
            </SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}

export function InvoiceCountBarChart({ data: allData = [], title = 'Monthly Invoice Count' }) {
  const data = allData.slice(-MAX_MONTHS);
  const [width, setWidth] = useState(300);
  const height = 165;
  const padL = 28;
  const padR = 12;
  const padT = 20;
  const padB = 28;
  const chartW = Math.max(120, width - padL - padR);
  const chartH = height - padT - padB;
  const maxCount = Math.max(...data.map((d) => d.count || 0), 1);
  // All months, not just the 12 drawn, so it matches the invoice totals elsewhere.
  const totalCount = allData.reduce((sum, d) => sum + (d.count || 0), 0);

  return (
    <View
      style={[styles.card, shadows.card]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 32)}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{totalCount} total</Text>
        </View>
      </View>

      {data.length === 0 ? (
        <Text style={styles.empty}>No invoice count data</Text>
      ) : (
        <Svg width={width} height={height}>
          <Line
            x1={padL}
            y1={padT + chartH}
            x2={padL + chartW}
            y2={padT + chartH}
            stroke={colors.borderStrong}
            strokeWidth={1}
          />
          {data.map((d, idx) => {
            const slotW = chartW / data.length;
            const barW = Math.min(32, slotW * 0.52);
            const barH = Math.max(5, ((d.count || 0) / maxCount) * chartH);
            const x = padL + idx * slotW + (slotW - barW) / 2;
            const y = padT + chartH - barH;
            return (
              <Rect
                key={`bar-${d.monthKey || d.label}`}
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={5}
                fill={idx === data.length - 1 ? colors.brandRed : colors.primary}
              />
            );
          })}
          {data.map((d, idx) => {
            const slotW = chartW / data.length;
            const cx = padL + idx * slotW + slotW / 2;
            const barH = Math.max(5, ((d.count || 0) / maxCount) * chartH);
            const y = padT + chartH - barH;
            return (
              <SvgText
                key={`val-${d.monthKey || d.label}`}
                x={cx}
                y={Math.max(12, y - 5)}
                fontSize={10}
                fontWeight="700"
                fill={colors.text}
                textAnchor="middle"
              >
                {String(d.count || 0)}
              </SvgText>
            );
          })}
          {data.map((d, idx) => {
            const slotW = chartW / data.length;
            const cx = padL + idx * slotW + slotW / 2;
            return (
              <SvgText
                key={`xl-${d.monthKey || d.label}`}
                x={cx}
                y={height - 8}
                fontSize={10}
                fill={colors.secondaryText}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

export function CustomerRevenueChart({ data = [], title = 'Customer-wise Invoiced Revenue' }) {
  const maxRevenue = Math.max(...data.map((d) => d.revenue || 0), 1);

  return (
    <View style={[styles.card, shadows.card]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>Top {data.length}</Text>
        </View>
      </View>

      {data.length === 0 ? (
        <Text style={styles.empty}>No customer revenue data</Text>
      ) : (
        data.map((item, idx) => {
          const pct = Math.max(6, Math.round(((item.revenue || 0) / maxRevenue) * 100));
          return (
            <View key={item.customerName} style={styles.custRow}>
              <View style={styles.custTop}>
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>{idx + 1}</Text>
                </View>
                <Text style={styles.custName} numberOfLines={1}>
                  {item.customerName}
                </Text>
                <Text style={styles.custVal}>{formatINR(item.revenue)}</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${pct}%`,
                      backgroundColor: idx === 0 ? colors.primary : '#3B63A8',
                    },
                  ]}
                />
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  pill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  pillText: {
    fontSize: fonts.caption,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  empty: {
    fontSize: fonts.body,
    color: colors.secondaryText,
    paddingVertical: spacing.lg,
    textAlign: 'center',
  },
  custRow: {
    marginBottom: spacing.md,
  },
  custTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  rankBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  rankText: {
    fontSize: fonts.caption,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  custName: {
    flex: 1,
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.text,
    marginRight: spacing.sm,
  },
  custVal: {
    fontSize: fonts.small,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  track: {
    height: 8,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
  },
});
