#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long sum[155], dp[155][155];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        sum[i] = sum[i - 1] + x;
    }
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= n; ++i) {
            int j = i + len - 1;
            dp[i][j] = INF;
            long long w = sum[j] - sum[i - 1];
            for (int k = i; k < j; ++k) {
                long long cand = dp[i][k] + dp[k + 1][j] + w;
                if (cand < dp[i][j]) dp[i][j] = cand;
            }
        }
    }
    cout << (n == 1 ? 0 : dp[1][n]) << '\n';
    return 0;
}
