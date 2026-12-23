#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> lc(n + 1), rc(n + 1);
    for (int i = 1; i <= n; ++i) cin >> lc[i] >> rc[i];
    queue<int> q;
    q.push(1);
    bool first = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        if (!first) cout << ' ';
        first = false;
        cout << u;
        if (lc[u] != 0) q.push(lc[u]);
        if (rc[u] != 0) q.push(rc[u]);
    }
    cout << '\n';
    return 0;
}
