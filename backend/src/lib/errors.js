// Нийтлэг алдааны формат: { message, field? } — docs/04-api-pages.md "Алдааны формат".
export class ApiError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
  toJSON() {
    return this.field ? { message: this.message, field: this.field } : { message: this.message };
  }
}

export const validationError = (field, message) => new ApiError(422, message, field);
export const unauthorized = (message = 'Нэвтрээгүй байна') => new ApiError(401, message);
export const forbidden = (message = 'Эрх хүрэхгүй байна') => new ApiError(403, message);
export const notFound = (message = 'Олдсонгүй') => new ApiError(404, message);
export const conflict = (message, field) => new ApiError(409, message, field);
