#include <limits.h>
#include <stdio.h>
#include <string.h>

struct payload { const unsigned char *data; size_t len; };
#include "payloads.h"
_Static_assert(CHAR_BIT == 8, "the snapshot requires 8-bit bytes");

static int invalid_args(void) {
    fputs("agent-skills hook: invalid hook arguments\n", stderr);
    return 1;
}

int main(int argc, char **argv) {
    if (argc < 3) return invalid_args();
    const int muse = strcmp(argv[1], "muse") == 0;
    if (!muse && strcmp(argv[1], "claude") && strcmp(argv[1], "codex"))
        return invalid_args();
    int event;
    if (strcmp(argv[2], "SessionStart") == 0) event = 0;
    else if (strcmp(argv[2], "SubagentStart") == 0) event = 1;
    else return invalid_args();
    const struct payload p = frames[2 * muse + event];
    if (fwrite(p.data, 1, p.len, stdout) != p.len || fflush(stdout) == EOF)
        return 1;
    return 0;
}
