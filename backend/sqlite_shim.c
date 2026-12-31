#include <stddef.h>
#include <stdint.h>
#include <string.h>

#include "sqlite3.h"

/* SQLite hands back pointer + byte length; copy into Blood-owned buffers. */
size_t gate_sqlite_copy_text(uint64_t stmt_raw, int32_t col, uint8_t *out, size_t cap) {
    sqlite3_stmt *stmt = (sqlite3_stmt *)(uintptr_t)stmt_raw;
    int n = sqlite3_column_bytes(stmt, (int)col);
    if (n <= 0) return 0;
    const unsigned char *src = sqlite3_column_text(stmt, (int)col);
    if (src == NULL || out == NULL || (size_t)n > cap) return 0;
    memcpy(out, src, (size_t)n);
    return (size_t)n;
}

size_t gate_sqlite_copy_blob(uint64_t stmt_raw, int32_t col, uint8_t *out, size_t cap) {
    sqlite3_stmt *stmt = (sqlite3_stmt *)(uintptr_t)stmt_raw;
    int n = sqlite3_column_bytes(stmt, (int)col);
    if (n <= 0) return 0;
    const void *src = sqlite3_column_blob(stmt, (int)col);
    if (src == NULL || out == NULL || (size_t)n > cap) return 0;
    memcpy(out, src, (size_t)n);
    return (size_t)n;
}
