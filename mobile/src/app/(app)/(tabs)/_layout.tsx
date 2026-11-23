import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../auth/useAuth';
import { colors, type IconName } from '../../../ui';
import { quyenCua } from '../../../auth/quyen';
import { vaiTroHieuLuc } from '../../../auth/permissions';
import { useNavBadges } from '../../../auth/useNavBadges';

export default function TabLayout() {
  const { user } = useAuth();
  const cuDan = !!user?.roles.includes('RESIDENT');
  const badges = useNavBadges(vaiTroHieuLuc(quyenCua(user)));

  // Cư dân: Phí riêng một tab, menu gọi là "Dịch vụ". Nhân viên: không có tab Phí, menu là "Chức năng".
  const TAB: { name: string; title: string; icon: IconName; an?: boolean }[] = [
    { name: 'index', title: 'Tổng quan', icon: 'home-outline' },
    { name: 'phi', title: 'Phí', icon: 'receipt-outline', an: !cuDan },
    { name: 'dich-vu', title: cuDan ? 'Dịch vụ' : 'Chức năng', icon: 'grid-outline' },
    { name: 'tro-ly', title: 'Trợ lý', icon: 'chatbubble-ellipses-outline' },
    { name: 'tai-khoan', title: 'Tài khoản', icon: 'person-circle-outline' },
  ];
  const badgeValue = (paths: string[]) => {
    const total = paths.reduce((sum, path) => sum + (badges[path] ?? 0), 0);
    return total > 99 ? '99+' : total || undefined;
  };

  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, headerTintColor: colors.text }}>
      {TAB.map(t => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            href: t.an ? null : undefined,
            tabBarBadge: t.name === 'phi' && badges['/phi-cua-toi']
              ? (badges['/phi-cua-toi'] > 99 ? '99+' : badges['/phi-cua-toi'])
              : t.name === 'dich-vu'
                ? badgeValue(cuDan
                  ? ['/resident/notifications', '/resident/visitors', '/resident/parcels']
                  : ['/operations/khach', '/operations/yeu-cau', '/operations/dat-cho', '/operations/doi-thong-tin', '/security/canh-bao', '/security/khach', '/security/giao-hang', '/security/su-co', '/emergencies'])
                : undefined,
            tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} size={size} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
