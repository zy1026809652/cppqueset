#include <bits/stdc++.h>
using namespace std;

const long long NEG = -(long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, NEG);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = w; j <= V; ++j)
            if (dp[j - w] > NEG / 2 && dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
    }
    if (dp[V] <= NEG / 2) cout << -1 << '\n';
    else cout << dp[V] << '\n';
    return 0;
}
