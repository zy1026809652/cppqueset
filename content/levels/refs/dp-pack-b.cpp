#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, -1);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = W; j >= w; --j) {
            if (dp[j - w] != -1) {
                long long cand = dp[j - w] + v;
                if (cand > dp[j]) dp[j] = cand;
            }
        }
    }
    cout << dp[W] << '\n';
    return 0;
}
