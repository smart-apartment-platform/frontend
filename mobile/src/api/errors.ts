/** Lỗi API hoặc kết nối, dùng chung cho mọi giao thức của Mobile. */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly title?: string;
  /** Lỗi ràng buộc theo từng trường (`errors` của ProblemDetail 400), nếu backend gửi kèm. */
  readonly errors?: Record<string, string>;

  constructor(status: number, detail: string, title?: string, errors?: Record<string, string>) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.title = title;
    this.errors = errors;
  }
}
