#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first = true;

void postorder(int u) {
    if (u == -1) return;
    postorder(lc[u]);
    postorder(rc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    postorder(0);
    cout << '\n';
    return 0;
}
