#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first;

void pre(int u) {
    if (u == -1) return;
    if (!first) cout << ' ';
    first = false;
    cout << u;
    pre(lc[u]);
    pre(rc[u]);
}
void ino(int u) {
    if (u == -1) return;
    ino(lc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
    ino(rc[u]);
}
void post(int u) {
    if (u == -1) return;
    post(lc[u]);
    post(rc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 1; i <= n; ++i) cin >> lc[i] >> rc[i];
    first = true; pre(1); cout << '\n';
    first = true; ino(1); cout << '\n';
    first = true; post(1); cout << '\n';
    return 0;
}
