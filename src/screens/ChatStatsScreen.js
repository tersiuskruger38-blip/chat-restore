import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, StyleSheet, ActivityIndicator, Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getChatStats } from '../database/db';
import { useTheme } from '../ThemeContext';
import { AVATAR_COLORS, hashName } from '../components/AvatarPlaceholder';

const SCREEN_WIDTH = Dimensions.get('window').width;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Bar({ value, maxValue, color, label, count }) {
  const width = maxValue > 0 ? (value / maxValue) * 100 : 0;
  return (
    <View style={{ marginVertical: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ width: 36, fontSize: 12, color: '#8696A0', textAlign: 'right' }}>{label}</Text>
        <View style={{ flex: 1, height: 20, backgroundColor: 'rgba(128,128,128,0.1)', borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: `${width}%`, height: '100%', backgroundColor: color, borderRadius: 4 }} />
        </View>
        <Text style={{ width: 40, fontSize: 12, color: '#8696A0', textAlign: 'right' }}>{count}</Text>
      </View>
    </View>
  );
}

function StatCard({ title, icon, children, colors }) {
  return (
    <View style={{
      backgroundColor: colors.bubbleOther,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 2,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
        <Ionicons name={icon} size={20} color={colors.headerDark} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.textPrimary }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function ChatStatsScreen({ route }) {
  const { chatId } = route.params;
  const { colors } = useTheme();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      getChatStats(chatId).then(s => {
        setStats(s);
        setLoading(false);
      });
    }, [chatId])
  );

  const styles = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.listBackground },
    content: { padding: 16 },
    bigNumber: { fontSize: 32, fontWeight: '700', color: colors.headerDark },
    bigLabel: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    overviewRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 },
    overviewItem: { alignItems: 'center' },
  }), [colors]);

  if (loading) {
    return (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.headerDark} />
      </View>
    );
  }

  if (!stats) return null;

  const minTime = stats.dateRange?.minDate ? new Date(stats.dateRange.minDate).getTime() : 0;
  const maxTime = stats.dateRange?.maxDate ? new Date(stats.dateRange.maxDate).getTime() : 0;
  const daySpan = (minTime && maxTime && isFinite(minTime) && isFinite(maxTime) && maxTime >= minTime)
    ? Math.max(1, Math.ceil((maxTime - minTime) / (1000 * 60 * 60 * 24)))
    : 1;
  const avgPerDay = (stats.total / daySpan).toFixed(1);
  const totalMedia = stats.mediaStats.reduce((sum, m) => sum + m.count, 0);

  const maxAuthorCount = stats.perAuthor.length > 0 ? stats.perAuthor[0].count : 1;
  const maxDowCount = Math.max(...stats.perDayOfWeek.map(d => d.count), 1);
  const maxHourCount = Math.max(...stats.perHour.map(h => h.count), 1);

  // Fill in missing hours (0-23)
  const hourData = Array.from({ length: 24 }, (_, i) => {
    const found = stats.perHour.find(h => h.hour === i);
    return { hour: i, count: found ? found.count : 0 };
  });

  // Fill in missing days (0-6)
  const dowData = Array.from({ length: 7 }, (_, i) => {
    const found = stats.perDayOfWeek.find(d => d.dow === i);
    return { dow: i, count: found ? found.count : 0 };
  });

  const mediaIcons = { image: 'image-outline', video: 'videocam-outline', voice: 'mic-outline', audio: 'musical-note-outline', document: 'document-outline' };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Overview */}
      <StatCard title="Overview" icon="chatbubbles-outline" colors={colors}>
        <View style={styles.overviewRow}>
          <View style={styles.overviewItem}>
            <Text style={styles.bigNumber}>{stats.total.toLocaleString()}</Text>
            <Text style={styles.bigLabel}>messages</Text>
          </View>
          <View style={styles.overviewItem}>
            <Text style={styles.bigNumber}>{daySpan.toLocaleString()}</Text>
            <Text style={styles.bigLabel}>days</Text>
          </View>
          <View style={styles.overviewItem}>
            <Text style={styles.bigNumber}>{avgPerDay}</Text>
            <Text style={styles.bigLabel}>msg/day</Text>
          </View>
        </View>
        {stats.dateRange.minDate && (
          <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center' }}>
            {new Date(stats.dateRange.minDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
            {' — '}
            {new Date(stats.dateRange.maxDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          </Text>
        )}
      </StatCard>

      {/* Per participant */}
      <StatCard title="Messages per person" icon="people-outline" colors={colors}>
        {stats.perAuthor.map((a, i) => {
          const color = AVATAR_COLORS[hashName(a.author) % AVATAR_COLORS.length];
          const pct = stats.total > 0 ? ((a.count / stats.total) * 100).toFixed(0) : 0;
          return (
            <View key={a.author} style={{ marginVertical: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary }} numberOfLines={1}>
                  {a.author}
                </Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                  {a.count.toLocaleString()} ({pct}%)
                </Text>
              </View>
              <View style={{ height: 8, backgroundColor: 'rgba(128,128,128,0.1)', borderRadius: 4, overflow: 'hidden' }}>
                <View style={{ width: `${(a.count / maxAuthorCount) * 100}%`, height: '100%', backgroundColor: color, borderRadius: 4 }} />
              </View>
            </View>
          );
        })}
      </StatCard>

      {/* Day of week */}
      <StatCard title="Most active days" icon="calendar-outline" colors={colors}>
        {dowData.map(d => (
          <Bar
            key={d.dow}
            label={DAY_NAMES[d.dow]}
            value={d.count}
            maxValue={maxDowCount}
            color={colors.accent}
            count={d.count.toLocaleString()}
          />
        ))}
      </StatCard>

      {/* Hour of day */}
      <StatCard title="Most active hours" icon="time-outline" colors={colors}>
        {hourData.map(h => (
          <Bar
            key={h.hour}
            label={`${h.hour.toString().padStart(2, '0')}h`}
            value={h.count}
            maxValue={maxHourCount}
            color={colors.headerLight}
            count={h.count.toLocaleString()}
          />
        ))}
      </StatCard>

      {/* Media breakdown */}
      {totalMedia > 0 && (
        <StatCard title="Media shared" icon="attach-outline" colors={colors}>
          {stats.mediaStats.map(m => (
            <View key={m.media_type} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 }}>
              <Ionicons name={mediaIcons[m.media_type] || 'document-outline'} size={20} color={colors.headerDark} />
              <Text style={{ flex: 1, fontSize: 14, color: colors.textPrimary, textTransform: 'capitalize' }}>
                {m.media_type === 'voice' ? 'Voice notes' : m.media_type + 's'}
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textPrimary }}>
                {m.count.toLocaleString()}
              </Text>
            </View>
          ))}
        </StatCard>
      )}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}
