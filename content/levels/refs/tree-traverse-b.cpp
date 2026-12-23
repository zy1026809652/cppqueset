#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first = true;

void preorder(int u) {
    if (u == -1) return;
    if (!first) cout << ' ';
    first = false;
    cout << u;
    preorder(lc[u]);
    preorder(rc[u]);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    preorder(0);
    cout << '\n';
    return 0;
}
