import { changeFieldLabel, formatChangeValue, type ChangeRequest } from '../api/changeRequests';
import '../styles/hop-dong.css';

/** Bảng so sánh giá trị hiện tại và giá trị đề nghị — dùng cả ở trang duyệt lẫn hồ sơ cư dân. */
export function ChangeCompareTable({ req }: { req: ChangeRequest }) {
  return (
    <div className="cr-wrap">
      <table className="cr-compare">
        <thead><tr><th>Trường</th><th>Hiện tại</th><th>Đề nghị</th></tr></thead>
        <tbody>
          {Object.entries(req.changes).map(([k, v]) => (
            <tr key={k}>
              <td className="cr-field">{changeFieldLabel(k)}</td>
              <td className="cr-old">{formatChangeValue(k, req.oldValues[k])}</td>
              <td className="cr-new">{formatChangeValue(k, v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
