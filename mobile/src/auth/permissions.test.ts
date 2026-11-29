import { describe, expect, it } from 'vitest';
import { visibleNav, staffLanding } from './nav';
import { canSee, landingPath, vaiTroHieuLuc } from './permissions';
import { coQuyen, quyenCua } from './quyen';

describe('mobile role and permission matrix', () => {
  it('keeps resident routes separate from staff routes', () => {
    expect(canSee('/tong-quan', ['RESIDENT'])).toBe(true);
    expect(canSee('/dashboard', ['RESIDENT'])).toBe(false);
    expect(canSee('/security/khach', ['RESIDENT'])).toBe(false);
    expect(landingPath(['RESIDENT'])).toBe('/tong-quan');
  });

  it('gives manager read access only where the route matrix allows it', () => {
    expect(canSee('/dashboard', ['MANAGER'])).toBe(true);
    expect(canSee('/security/canh-bao', ['MANAGER'])).toBe(true);
    expect(canSee('/security/cua', ['MANAGER'])).toBe(false);
    expect(landingPath(['MANAGER'])).toBe('/dashboard');
    expect(staffLanding(['MANAGER'])).toBe('/dashboard');
  });

  it('expands ADMIN to staff visibility but never to resident-only data', () => {
    expect(vaiTroHieuLuc(['ADMIN'])).toEqual(['ADMIN', 'MANAGER', 'SECURITY']);
    expect(canSee('/accounts', ['ADMIN'])).toBe(true);
    expect(canSee('/security/cua', ['ADMIN'])).toBe(true);
    expect(canSee('/resident/apartment', ['ADMIN'])).toBe(false);
    expect(landingPath(['ADMIN'])).toBe('/admin');
    expect(staffLanding(['ADMIN'])).toBe('/admin');
  });

  it('opens manager operations for a security user only with the matching extra permission', () => {
    const user = { roles: ['SECURITY'], permissions: ['REQUEST_MANAGE'] };
    expect(quyenCua(user)).toEqual(['SECURITY', 'PERM_REQUEST_MANAGE']);
    expect(coQuyen(user, 'REQUEST_MANAGE')).toBe(true);
    expect(coQuyen(user, 'NOTIFICATION_SEND')).toBe(false);
    expect(canSee('/operations/yeu-cau', quyenCua(user))).toBe(true);
    expect(canSee('/operations/thong-bao', quyenCua(user))).toBe(false);
  });

  it('filters navigation groups instead of exposing forbidden items', () => {
    const residentRoutes = visibleNav(['RESIDENT']).flatMap(g => g.items.map(i => i.path));
    const securityRoutes = visibleNav(['SECURITY']).flatMap(g => g.items.map(i => i.path));

    expect(residentRoutes).toContain('/resident/visitors');
    expect(residentRoutes).not.toContain('/accounts');
    expect(residentRoutes).not.toContain('/security');
    expect(securityRoutes).toContain('/security/tra-cuu');
    expect(securityRoutes).not.toContain('/billing');
  });

  it('exposes the full system group to ADMIN on mobile', () => {
    const adminRoutes = visibleNav(['ADMIN']).flatMap(g => g.items.map(i => i.path));
    expect(adminRoutes).toEqual(expect.arrayContaining([
      '/accounts', '/audit', '/agent-knowledge', '/agent-history', '/agent-dashboard',
    ]));
  });
});
