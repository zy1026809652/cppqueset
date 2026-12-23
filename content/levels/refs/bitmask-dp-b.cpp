#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long cost[15][15], dp[1 << 14][14];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < n; ++j)
            cin >> cost[i][j];
    int M = 1 << n;
    for (int s = 0; s < M; ++s)
        for (int u = 0; u < n; ++u)
            dp[s][u] = INF;
    dp[1][0] = 0;
    for (int s = 1; s < M; ++s) {
        if (!(s & 1)) continue;
        for (int u = 0; u < n; ++u) {
            if (dp[s][u] >= INF) continue;
            for (int v = 0; v < n; ++v) {
                if ((s & (1 << v)) || cost[u][v] == -1) continue;
                int ns = s | (1 << v);
                if (dp[s][u] + cost[u][v] < dp[ns][v]) dp[ns][v] = dp[s][u] + cost[u][v];
            }
        }
    }
    long long ans = INF;
    int full = M - 1;
    for (int u = 1; u < n; ++u) {
        if (dp[full][u] < INF && cost[u][0] != -1) {
            if (dp[full][u] + cost[u][0] < ans) ans = dp[full][u] + cost[u][0];
        }
    }
    if (ans >= INF / 2) cout << -1 << '\n';
    else cout << ans << '\n';
    return 0;
}
