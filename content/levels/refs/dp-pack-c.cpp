#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, 0);
    dp[0] = 1;
    for (int i = 0; i < n; ++i) {
        int w;
        cin >> w;
        for (int j = W; j >= w; --j) {
            dp[j] += dp[j - w];
            if (dp[j] >= MOD) dp[j] -= MOD;
        }
    }
    cout << dp[W] << '\n';
    return 0;
}
