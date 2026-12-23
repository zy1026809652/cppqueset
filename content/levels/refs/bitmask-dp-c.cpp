#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    if (!(cin >> m >> n)) return 0;
    vector<long long> cost(n);
    vector<int> smask(n, 0);
    for (int i = 0; i < n; ++i) {
        int cnt;
        cin >> cost[i] >> cnt;
        int mk = 0;
        for (int j = 0; j < cnt; ++j) {
            int x;
            cin >> x;
            mk |= (1 << x);
        }
        smask[i] = mk;
    }
    int M = 1 << m;
    vector<long long> dp(M, INF);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int mk = smask[i];
        long long c = cost[i];
        for (int s = 0; s < M; ++s) {
            if (dp[s] >= INF) continue;
            int ns = s | mk;
            if (dp[s] + c < dp[ns]) dp[ns] = dp[s] + c;
        }
    }
    if (dp[M - 1] >= INF / 2) cout << -1 << '\n';
    else cout << dp[M - 1] << '\n';
    return 0;
}
