#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = w; j <= V; ++j)
            if (dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
    }
    cout << dp[V] << '\n';
    return 0;
}
