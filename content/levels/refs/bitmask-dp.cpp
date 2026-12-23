#include <bits/stdc++.h>
using namespace std;

long long dp[85][512], ndp[85][512];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    int M = 1 << n;
    vector<int> bits(M, 0), masks, cnt;
    for (int s = 1; s < M; ++s) bits[s] = bits[s >> 1] + (s & 1);
    for (int s = 0; s < M; ++s) {
        if (s & (s << 1)) continue;
        masks.push_back(s);
        cnt.push_back(bits[s]);
    }
    int sz = (int)masks.size();
    for (int a = 0; a < sz; ++a)
        if (cnt[a] <= k) dp[cnt[a]][a] = 1;
    for (int row = 2; row <= n; ++row) {
        for (int j = 0; j <= k; ++j)
            for (int a = 0; a < sz; ++a) ndp[j][a] = 0;
        for (int a = 0; a < sz; ++a) {
            int s = masks[a];
            for (int b = 0; b < sz; ++b) {
                int t = masks[b];
                if ((s & t) || ((s << 1) & t) || (s & (t << 1))) continue;
                for (int j = 0; j + cnt[a] <= k; ++j)
                    ndp[j + cnt[a]][a] += dp[j][b];
            }
        }
        for (int j = 0; j <= k; ++j)
            for (int a = 0; a < sz; ++a) dp[j][a] = ndp[j][a];
    }
    long long ans = 0;
    for (int a = 0; a < sz; ++a) ans += dp[k][a];
    cout << ans << '\n';
    return 0;
}
