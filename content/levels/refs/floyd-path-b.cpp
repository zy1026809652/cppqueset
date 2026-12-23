#include <bits/stdc++.h>
using namespace std;

bool reach[105][105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i) reach[i][i] = true;
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        reach[u][v] = reach[v][u] = true;
    }
    for (int k = 1; k <= n; ++k)
        for (int i = 1; i <= n; ++i) {
            if (!reach[i][k]) continue;
            for (int j = 1; j <= n; ++j)
                if (reach[k][j]) reach[i][j] = true;
        }
    long long ans = 0;
    for (int i = 1; i <= n; ++i)
        for (int j = i + 1; j <= n; ++j)
            if (!reach[i][j]) ++ans;
    cout << ans << '\n';
    return 0;
}
