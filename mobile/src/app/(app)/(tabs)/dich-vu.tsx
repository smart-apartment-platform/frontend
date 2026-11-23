import { router } from 'expo-router';
import { useAuth } from '../../../auth/useAuth';
import { quyenCua } from '../../../auth/quyen';
import { visibleNav } from '../../../auth/nav';
import { vaiTroHieuLuc } from '../../../auth/permissions';
import { useNavBadges } from '../../../auth/useNavBadges';
import { Badge, ListItem, Panel, Screen } from '../../../ui';

/** Menu chức năng theo vai trò — tương ứng thanh bên của web, lọc bằng cùng bảng quyền. */
export default function ChucNangScreen() {
  const { user } = useAuth();
  const badges = useNavBadges(vaiTroHieuLuc(quyenCua(user)));
  // Màn tổng quan đã nằm ở tab đầu: bỏ khỏi menu để khỏi trùng.
  const nhom = visibleNav(quyenCua(user))
    .map(g => ({ ...g, items: g.items.filter(it => it.path !== '/admin' && it.path !== '/dashboard') }))
    .filter(g => g.items.length > 0);
  return (
    <Screen>
      {nhom.map(g => (
        <Panel key={g.title} title={g.title}>
          {g.items.map(it => (
            <ListItem key={it.route} icon={it.icon} title={it.title} chevron
              right={badges[it.path] ? <Badge tone="danger">{badges[it.path] > 99 ? '99+' : badges[it.path]}</Badge> : undefined}
              onPress={() => router.push(it.href)} />
          ))}
        </Panel>
      ))}
    </Screen>
  );
}
