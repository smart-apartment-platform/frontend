import type { ReactNode } from 'react';
import { Building2, ScanFace, ShieldCheck, Sparkles } from 'lucide-react';

const DIEM_NOI_BAT = [
  { icon: ScanFace, tieuDe: 'Ra vào bằng khuôn mặt', moTa: 'Camera nhận diện cư dân và phương tiện tại cổng.' },
  { icon: ShieldCheck, tieuDe: 'An ninh 24/7', moTa: 'Cảnh báo tức thời, tuần tra và khẩn cấp SOS.' },
  { icon: Sparkles, tieuDe: 'Trợ lý AI', moTa: 'Tra cứu hoá đơn, tiện ích, thông báo bằng hội thoại.' },
];

/** Khung chung cho các trang công khai (đăng nhập, đăng ký, quên mật khẩu):
 *  panel thương hiệu bên trái (ẩn trên điện thoại) và thẻ form bên phải. */
export function AuthShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="login-page">
      <aside className="auth-hero" aria-hidden="true">
        <div className="auth-hero-brand">
          <span className="auth-hero-logo"><Building2 className="w-5 h-5" /></span>
          SmartRes
        </div>
        <div className="auth-hero-copy">
          <h2>Quản lý chung cư thông minh, an toàn và gọn nhẹ.</h2>
          <ul>
            {DIEM_NOI_BAT.map(({ icon: Icon, tieuDe, moTa }) => (
              <li key={tieuDe}>
                <span><Icon className="w-4 h-4" /></span>
                <div><b>{tieuDe}</b>{moTa}</div>
              </li>
            ))}
          </ul>
        </div>
        <SkylineSvg />
      </aside>
      <section className="auth-main">
        <div className={`fade-in solid-panel login-card${wide ? ' wide' : ''}`}>{children}</div>
        <p className="auth-copyright">© {new Date().getFullYear()} SmartRes · Smart Residence Platform</p>
      </section>
    </main>
  );
}

/** Đường chân trời toà nhà vẽ nét, cửa sổ sáng rải rác. */
function SkylineSvg() {
  const toaNha = [
    { x: 0, w: 70, h: 120 }, { x: 78, w: 90, h: 210 }, { x: 176, w: 60, h: 150 },
    { x: 244, w: 110, h: 280 }, { x: 362, w: 70, h: 180 }, { x: 440, w: 96, h: 240 }, { x: 544, w: 56, h: 130 },
  ];
  return (
    <svg className="auth-skyline" viewBox="0 0 600 300" preserveAspectRatio="xMidYMax slice">
      {toaNha.map(({ x, w, h }, i) => {
        const y = 300 - h;
        const cuaSo = [];
        for (let r = y + 18; r < 290; r += 22)
          for (let c = x + 12; c < x + w - 12; c += 18)
            if ((r * 7 + c * 3 + i) % 5 === 0) cuaSo.push(<rect key={`${r}-${c}`} x={c} y={r} width="8" height="10" className="win" />);
        return (
          <g key={x}>
            <rect x={x} y={y} width={w} height={h} className="tower" />
            {cuaSo}
          </g>
        );
      })}
    </svg>
  );
}
