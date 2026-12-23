#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    dp[0] = 1;
    for (int i = 0; i < n; ++i) {
        int c;
        cin >> c;
        for (int j = c; j <= V; ++j) {
            dp[j] += dp[j - c];
            if (dp[j] >= MOD) dp[j] -= MOD;
        }
    }
    cout << dp[V] << '\n';
    return 0;
}
