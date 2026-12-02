/**
 * Xác định chế độ lưu trữ của Backend:
 * - STORAGE_MODE=postgres -> dùng PostgreSQL qua TypeORM
 * - Mặc định (memory) -> dùng MemoryStoreService có dữ liệu seed chuẩn Mock (không crash khi chưa chạy Docker PG)
 */
export function isPostgresEnabled(): boolean {
  return (process.env.STORAGE_MODE || 'memory').toLowerCase() === 'postgres';
}
