#include <windows.h>
#include "qrencode.h"

/* The Windows build of libqrencode lacks pthread locking for its caches. */
QRcode *booth_qr_encode(const char *text, int version, int level) {
    static SRWLOCK lock = SRWLOCK_INIT;
    AcquireSRWLockExclusive(&lock);
    QRcode *code = QRcode_encodeString8bit(text, version, (QRecLevel)level);
    ReleaseSRWLockExclusive(&lock);
    return code;
}
