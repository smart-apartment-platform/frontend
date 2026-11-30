/** Lỗi API hoặc kết nối, dùng chung cho mọi giao thức của Mobile. */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly title?: string;

  constructor(status: number, detail: string, title?: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.title = title;
  }
}
